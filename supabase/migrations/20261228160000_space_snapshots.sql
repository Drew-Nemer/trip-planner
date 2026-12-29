-- Copies of a household, so a mistake or a bad release can be undone.
--
-- Supabase's free plan keeps no backup that can be downloaded, so the app
-- keeps its own. Four functions and one table:
--
--   export_space()      everything the caller's household holds, as one JSON
--                       object. Offered as "Download a copy".
--   take_snapshot()     stores that object in space_snapshots. The app calls
--                       it the first time a household is opened each day.
--   add_from_copy(tables)
--                       adds rows from a copy to the caller's household, so
--                       one deleted trip can come back where it was. It only
--                       adds: a row whose id is still in use is refused.
--   restore_space(data) fills a NEW, empty household from such an object.
--                       It never changes a household that already has rows.
--
-- All four run with the caller's own rights (security invoker). The caller
-- is the app server, sending a household's key as the `x-space-key` header,
-- so row level security scopes every read and write here exactly as it does
-- for any other request: a copy can only be taken of, stored for, or
-- restored into the household whose key is being sent.
--
-- Nothing here lists the app's tables. A table is covered when it lives in
-- `public` and has a `space_id` column, which every household table has, so
-- a table added later is exported and restored without anyone remembering.
-- A table that must stay out of a copy (accounts, secrets, pictures, the
-- copies themselves) is named in private.backup_tables() below, and the test
-- in supabase/tests/space-snapshots.sql fails until a new table is placed on
-- one side or the other.

create table public.space_snapshots (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces (id) on delete cascade,
  -- The clock, not the transaction's start, so copies always have an order.
  taken_at timestamptz not null default clock_timestamp(),
  -- Why it was taken: 'daily', or what was about to happen.
  reason text not null default 'daily' check (length(reason) between 1 and 80),
  data jsonb not null check (jsonb_typeof(data) = 'object')
);

create index space_snapshots_space_idx
  on public.space_snapshots (space_id, taken_at desc);

alter table public.space_snapshots enable row level security;

revoke all on public.space_snapshots from anon, authenticated;
grant select, insert, delete on public.space_snapshots to anon, authenticated;

create policy "space members" on public.space_snapshots
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));

-- The tables a copy holds: every household table the caller may read, apart
-- from the few that must never travel in a file.
create function private.backup_tables() returns setof text
language sql stable
set search_path = ''
as $$
  select c.relname::text
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  join pg_catalog.pg_attribute a on a.attrelid = c.oid
  where n.nspname = 'public'
    and c.relkind = 'r'
    and a.attname = 'space_id'
    and not a.attisdropped
    and pg_catalog.has_table_privilege(c.oid, 'select')
    and c.relname not in (
      -- The copies themselves.
      'space_snapshots',
      -- Who has saved the household to a Google account. A restored
      -- household starts with no accounts, like any new one.
      'space_accounts',
      -- Pictures. Thirty copies of 200 of them would fill the database.
      'plan_photos',
      -- What was ticked on the morning of leaving. Only of use that day.
      'leaving_ticks',
      -- Phones and what they were told. They belong to a phone, and the app
      -- writes them again.
      'push_devices',
      'reminders'
    )
  order by c.relname
$$;

grant execute on function private.backup_tables() to anon, authenticated;

create function public.export_space() returns jsonb
language plpgsql stable
set search_path = ''
as $$
declare
  space public.spaces;
  tables jsonb := '{}';
  table_name text;
  table_rows jsonb;
begin
  select s.* into space
  from public.spaces s
  where s.id = (select private.current_space_id());
  if not found then
    raise exception 'No household for this key' using errcode = 'P0002';
  end if;

  for table_name in select private.backup_tables() loop
    -- A fixed row order, so two copies of an unchanged household are equal.
    execute format(
      'select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text), ''[]''::jsonb)
       from public.%I t where t.space_id = $1',
      table_name
    ) into table_rows using space.id;
    tables := tables || jsonb_build_object(table_name, table_rows);
  end loop;

  return jsonb_build_object(
    'format', 'tripkit-household',
    'version', 1,
    'exported_at', now(),
    -- The key is what opens the household, so it never goes in a copy.
    'space', to_jsonb(space) - 'access_key',
    'tables', tables
  );
end
$$;

-- Stores a copy of the caller's household and returns its id, or null when
-- none was needed. A 'daily' copy is skipped when one was already taken
-- today, and any copy is skipped when nothing has changed since the last.
-- A copy is kept for 30 days, so the app can say until when a deleted trip
-- can come back. The newest one stays whatever its age, and there are never
-- more than 60.
create function public.take_snapshot(reason text default 'daily') returns uuid
language plpgsql volatile
set search_path = ''
as $$
declare
  household uuid := (select private.current_space_id());
  latest public.space_snapshots;
  copy jsonb;
  snapshot_id uuid;
begin
  if household is null then
    return null;
  end if;

  select s.* into latest
  from public.space_snapshots s
  where s.space_id = household
  order by s.taken_at desc
  limit 1;

  if take_snapshot.reason = 'daily'
    and latest.taken_at >= date_trunc('day', now()) then
    return null;
  end if;

  copy := public.export_space();
  if latest.data - 'exported_at' = copy - 'exported_at' then
    return null;
  end if;

  insert into public.space_snapshots (space_id, reason, data)
  values (household, take_snapshot.reason, copy)
  returning id into snapshot_id;

  delete from public.space_snapshots s
  where s.space_id = household
    and s.id <> snapshot_id
    and (
      s.taken_at < now() - interval '30 days'
      or s.id in (
        select old.id
        from public.space_snapshots old
        where old.space_id = household
        order by old.taken_at desc
        offset 60
      )
    );

  return snapshot_id;
end
$$;

-- Adds the rows of a copy to a household and returns how many each table
-- received, and which tables of the copy are not known any more.
--
-- Every row is filed under the given household whatever the copy says.
-- Columns the copy has and the table no longer does are ignored, and columns
-- the table has gained since take their defaults. Tables are filled parents
-- first, in an order worked out from the foreign keys.
--
-- It gives nobody anything new: it runs with the caller's own rights, so row
-- level security refuses any household but the one whose key is being sent.
create function private.fill_space(household uuid, tables jsonb) returns jsonb
language plpgsql volatile
set search_path = ''
as $$
declare
  remaining text[];
  ready text[];
  table_name text;
  column_list text;
  value_list text;
  inserted bigint;
  counts jsonb := '{}';
  skipped text[];
begin
  select coalesce(array_agg(t), '{}') into remaining
  from private.backup_tables() t
  where jsonb_typeof(tables -> t) = 'array';

  select array_agg(k) into skipped
  from jsonb_object_keys(tables) k
  where k <> all (remaining);

  while cardinality(remaining) > 0 loop
    -- Ready: every table it points at is already filled, or is not in the copy.
    select coalesce(array_agg(t), '{}') into ready
    from unnest(remaining) t
    where not exists (
      select 1
      from pg_catalog.pg_constraint k
      join pg_catalog.pg_class parent on parent.oid = k.confrelid
      where k.contype = 'f'
        and k.conrelid = format('public.%I', t)::regclass
        and k.confrelid <> k.conrelid
        and parent.relname = any (remaining)
    );
    if cardinality(ready) = 0 then
      raise exception 'Tables point at each other in a circle: %', remaining;
    end if;

    foreach table_name in array ready loop
      inserted := 0;
      if jsonb_array_length(tables -> table_name) > 0 then
        select
          string_agg(format('%I', a.attname), ', '),
          string_agg(
            case when a.attname = 'space_id' then '$2' else format('%I', a.attname) end,
            ', '
          )
        into column_list, value_list
        from pg_catalog.pg_attribute a
        where a.attrelid = format('public.%I', table_name)::regclass
          and a.attnum > 0
          and not a.attisdropped
          and (a.attname = 'space_id' or (tables -> table_name -> 0) ? a.attname);
        execute format(
          'insert into public.%I (%s)
           select %s from jsonb_populate_recordset(null::public.%I, $1)',
          table_name, column_list, value_list, table_name
        ) using tables -> table_name, household;
        get diagnostics inserted = row_count;
      end if;
      counts := counts || jsonb_build_object(table_name, inserted);
    end loop;

    select coalesce(array_agg(t), '{}') into remaining
    from unnest(remaining) t
    where t <> all (ready);
  end loop;

  return jsonb_build_object(
    'space_id', household,
    'rows', counts,
    'skipped', coalesce(to_jsonb(skipped), '[]'::jsonb)
  );
end
$$;

-- Adds rows from a copy to the household whose key is being sent. The app
-- picks them: one trip, and what it hangs on that is gone. One transaction,
-- so a trip comes back whole or not at all.
create function public.add_from_copy(tables jsonb) returns jsonb
language plpgsql volatile
set search_path = ''
as $$
declare
  household uuid := (select private.current_space_id());
begin
  if household is null then
    raise exception 'No household for this key' using errcode = 'P0002';
  end if;
  if jsonb_typeof(tables) is distinct from 'object' then
    raise exception 'This is not a copy of a household' using errcode = '22023';
  end if;
  return private.fill_space(household, tables);
end
$$;

-- Fills a new household from a copy and returns how many rows each table
-- received. The caller sends the NEW household's key, and gives every row a
-- new id first (the app does this), so the household the copy was taken from
-- is never touched and may still exist alongside.
--
-- It is one transaction: a copy that does not fit leaves nothing behind.
create function public.restore_space(data jsonb) returns jsonb
language plpgsql volatile
set search_path = ''
as $$
declare
  space_key text := (select private.request_space_key());
  column_list text;
begin
  if data ->> 'format' is distinct from 'tripkit-household'
    or jsonb_typeof(data -> 'space') is distinct from 'object'
    or jsonb_typeof(data -> 'tables') is distinct from 'object' then
    raise exception 'This is not a copy of a household' using errcode = '22023';
  end if;
  if jsonb_typeof(data -> 'version') is distinct from 'number'
    or (data ->> 'version')::numeric > 1 then
    raise exception 'This copy was made by a newer version of the app'
      using errcode = '22023';
  end if;
  if space_key is null or (select private.current_space_id()) is not null then
    raise exception 'A copy can only be restored into a new household'
      using errcode = '22023';
  end if;

  -- The household itself: every column the copy and the table share, with a
  -- new id, under the new key.
  select string_agg(format('%I', a.attname), ', ')
  into column_list
  from pg_catalog.pg_attribute a
  where a.attrelid = 'public.spaces'::regclass
    and a.attnum > 0
    and not a.attisdropped
    and a.attname not in ('id', 'access_key', 'created_at')
    and (data -> 'space') ? a.attname;
  execute format(
    'insert into public.spaces (%s, access_key)
     select %s, $2 from jsonb_populate_record(null::public.spaces, $1)',
    column_list, column_list
  ) using data -> 'space', space_key;

  return private.fill_space((select private.current_space_id()), data -> 'tables');
end
$$;

revoke execute on function
  private.fill_space(uuid, jsonb),
  public.export_space(), public.take_snapshot(text),
  public.add_from_copy(jsonb), public.restore_space(jsonb)
from public;
grant execute on function
  private.fill_space(uuid, jsonb),
  public.export_space(), public.take_snapshot(text),
  public.add_from_copy(jsonb), public.restore_space(jsonb)
to anon, authenticated;
