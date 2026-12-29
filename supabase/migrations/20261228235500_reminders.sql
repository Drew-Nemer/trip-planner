-- Reminders on the phone: "Leave by 6:15 PM for dinner at Harrison's".
--
-- Off until someone turns them on for their own phone. The app writes down
-- what to say and when. Every minute the database looks for something due and
-- wakes the app, which sends it. Nothing due, no call.
--
-- Additive: two new tables, two private ones, and the jobs that watch them.

-- One phone or computer that asked for reminders, in one household.
create table public.push_devices (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces (id) on delete cascade,
  -- Where its browser takes messages, and the keys that seal them.
  endpoint text not null check (endpoint like 'https://%' and length(endpoint) <= 1024),
  p256dh text not null check (length(p256dh) <= 128),
  auth text not null check (length(auth) <= 64),
  kinds text[] not null default '{leave,evening}',
  -- The zone it was in when last opened, for days whose place is unknown.
  time_zone text check (length(time_zone) <= 64),
  tested_at timestamptz,
  seen_at timestamptz not null default now(),
  -- Set when its browser says the address no longer works.
  gone_at timestamptz,
  created_at timestamptz not null default now(),
  unique (space_id, endpoint)
);

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null,
  trip_id uuid not null,
  activity_id uuid not null,
  kind text not null check (kind in ('leave', 'evening')),
  send_at timestamptz not null,
  -- A late reminder is worse than none: after this it is never sent.
  useless_after timestamptz not null,
  title text not null check (length(title) between 1 and 160),
  body text not null default '' check (length(body) <= 300),
  -- The page to open, inside the household: "/t/<trip>?day=2027-01-02".
  path text not null check (path like '/t/%' and length(path) <= 300),
  claimed_at timestamptz,
  claimed_by uuid,
  tries smallint not null default 0,
  sent_at timestamptz,
  failed_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (trip_id, space_id) references public.trips (id, space_id) on delete cascade,
  foreign key (activity_id, space_id) references public.activities (id, space_id) on delete cascade,
  check (useless_after > send_at),
  unique (activity_id, kind, send_at)
);

create index reminders_trip_idx on public.reminders (trip_id, space_id);
create index reminders_activity_idx on public.reminders (activity_id, space_id);
create index reminders_waiting_idx on public.reminders (send_at)
  where sent_at is null and failed_at is null;

alter table public.push_devices enable row level security;
alter table public.reminders enable row level security;

revoke all on public.push_devices, public.reminders from anon, authenticated;
grant select, insert, update, delete on public.push_devices, public.reminders
  to anon, authenticated;

create policy "space members" on public.push_devices
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));
create policy "space members" on public.reminders
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));

-- A plan that moved must never be announced at its old time, even in the
-- seconds before the app has worked out the new one.
create function private.forget_reminders() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  delete from public.reminders
  where activity_id = new.id and sent_at is null;
  return null;
end $$;

create trigger forget_reminders
  after update on public.activities
  for each row
  when (
    (old.day, old.start_time, old.leave_at, old.travel_minutes, old.status, old.title)
    is distinct from
    (new.day, new.start_time, new.leave_at, new.travel_minutes, new.status, new.title)
  )
  execute function private.forget_reminders();

-- A one-time code for each time the app is woken. It is all that travels
-- through pg_net, which keeps its requests readable until they are sent.
create table private.reminder_batches (
  code uuid primary key default gen_random_uuid(),
  made_at timestamptz not null default now(),
  used_at timestamptz
);
alter table private.reminder_batches enable row level security;

-- The app this database belongs to. Set by hand, once, in each database, so
-- the preview can never wake the live app. No row: nothing is ever sent.
create table private.app_address (
  only_one boolean primary key default true check (only_one),
  address text not null check (address ~ '^https?://[^/]+$')
);
alter table private.app_address enable row level security;

-- What could be sent this minute.
create function private.reminders_due() returns setof public.reminders
language sql stable
set search_path = ''
as $$
  select r.* from public.reminders r
  where r.sent_at is null
    and r.failed_at is null
    and r.send_at <= now()
    and r.useless_after > now()
    and r.tries < 6
    -- Taken by an earlier call that may still be sending it.
    and (r.claimed_at is null or r.claimed_at < now() - interval '2 minutes')
    and exists (
      select 1 from public.push_devices d
      where d.space_id = r.space_id and d.gone_at is null and r.kind = any (d.kinds)
    )
$$;

-- Run every minute.
create function private.wake_for_reminders() returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  home text := (select address from private.app_address);
  batch uuid;
begin
  if home is null or not exists (select 1 from private.reminders_due()) then
    return;
  end if;
  insert into private.reminder_batches default values returning code into batch;
  perform net.http_post(
    url := home || '/api/reminders/send',
    body := jsonb_build_object('code', batch),
    timeout_milliseconds := 5000
  );
end $$;

-- Run once a day.
create function private.tidy_reminders() returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  delete from private.reminder_batches where made_at < now() - interval '1 day';
  delete from public.reminders where useless_after < now() - interval '30 days';
  delete from public.push_devices where gone_at < now() - interval '30 days';
  if to_regclass('cron.job_run_details') is not null then
    -- One row a minute, and nothing else ever clears it.
    execute 'delete from cron.job_run_details where end_time < now() - interval ''7 days''';
  end if;
end $$;

-- The app hands in its code and gets what to send, once. Without a fresh code
-- it gets nothing, so the public key alone reads no one's reminders.
create function public.claim_reminders(batch uuid) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
  update private.reminder_batches set used_at = now()
  where code = batch and used_at is null and made_at > now() - interval '2 minutes';
  if not found then return null; end if;

  update public.reminders r
  set claimed_at = now(), claimed_by = batch, tries = r.tries + 1
  where r.id in (select due.id from private.reminders_due() due order by due.send_at limit 100);

  return jsonb_build_object(
    'address', (select address from private.app_address),
    'reminders', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id,
        'activity', r.activity_id,
        'kind', r.kind,
        'title', r.title,
        'body', r.body,
        'path', '/s/' || s.access_key || r.path,
        'due', r.send_at,
        'useless_after', r.useless_after,
        'devices', (
          select jsonb_agg(jsonb_build_object(
            'id', d.id, 'endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth))
          from public.push_devices d
          where d.space_id = r.space_id and d.gone_at is null and r.kind = any (d.kinds)
        )))
      from public.reminders r
      join public.spaces s on s.id = r.space_id
      where r.claimed_by = batch
    ), '[]'::jsonb)
  );
end $$;

-- How it went. Only speaks for the reminders that code was given.
create function public.settle_reminders(
  batch uuid, sent uuid[], again uuid[], failed uuid[], gone uuid[]
) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from private.reminder_batches
    where code = batch and used_at > now() - interval '5 minutes'
  ) then return; end if;

  update public.push_devices d set gone_at = now()
  where d.id = any (gone)
    and d.space_id in (select r.space_id from public.reminders r where r.claimed_by = batch);
  update public.reminders set sent_at = now()
  where claimed_by = batch and id = any (sent);
  update public.reminders set failed_at = now()
  where claimed_by = batch and id = any (failed) and sent_at is null;
  -- Free for the next minute, until it is useless.
  update public.reminders set claimed_at = null, claimed_by = null
  where claimed_by = batch and id = any (again) and sent_at is null;
end $$;

revoke execute on function
  private.forget_reminders(), private.reminders_due(),
  private.wake_for_reminders(), private.tidy_reminders()
  from public, anon, authenticated;
revoke execute on function
  public.claim_reminders(uuid),
  public.settle_reminders(uuid, uuid[], uuid[], uuid[], uuid[])
  from public, authenticated;
grant execute on function
  public.claim_reminders(uuid),
  public.settle_reminders(uuid, uuid[], uuid[], uuid[], uuid[])
  to anon;

-- The clock. A plain Postgres (the checks on GitHub, a laptop) has neither
-- extension, and simply never sends.
do $$
begin
  if (select count(*) = 2 from pg_available_extensions where name in ('pg_cron', 'pg_net')) then
    create extension if not exists pg_net with schema extensions;
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('reminders', '* * * * *', 'select private.wake_for_reminders()');
    perform cron.schedule('tidy-reminders', '17 8 * * *', 'select private.tidy_reminders()');
  end if;
end $$;
