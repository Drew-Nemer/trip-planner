-- A deleted plan can come back. The strip with "Undo" leaves after her next
-- tap, and until now the plan was gone for good with it. From now on the app
-- writes down what it deletes, and the end of that day says "Deleted" with
-- "Bring back".
--
-- A row is never taken out when its plan comes back: a plan returns under the
-- id it had, so a row whose plan is there again just isn't shown. The app
-- shows a row for 30 days. Nothing here clears older ones; they go with their
-- trip.
--
-- Additive: one new table, and photos that wait longer than they did. No row
-- is changed or removed by this file. Without it the app deletes and undoes
-- as before, and says nothing at the end of the day.

create table public.deleted_plans (
  -- The plan's own id. With the space in the key, no household can take up
  -- another's plan.
  id uuid not null,
  space_id uuid not null references public.spaces (id) on delete cascade,
  trip_id uuid not null,
  -- The plan as it was, and the outfits that were picked for it.
  plan jsonb not null
    check (jsonb_typeof(plan) = 'object' and length(plan::text) <= 20000),
  outfits uuid[] not null default '{}' check (cardinality(outfits) <= 200),
  deleted_at timestamptz not null default now(),
  primary key (id, space_id),
  foreign key (trip_id, space_id) references public.trips (id, space_id) on delete cascade
);

create index deleted_plans_trip_idx on public.deleted_plans (trip_id, space_id);
create index deleted_plans_space_idx on public.deleted_plans (space_id);

alter table public.deleted_plans enable row level security;
revoke all on public.deleted_plans from anon, authenticated;
grant select, insert, update on public.deleted_plans to anon, authenticated;

create policy "space members" on public.deleted_plans
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));

-- As before, except that the photo of a deleted plan waits as long as the
-- plan does. One that was taken off a plan is still cleared after a day.
create or replace function private.clear_plan_photos(household uuid) returns void
language sql security definer
set search_path = ''
as $$
  delete from public.plan_photos p
  where p.space_id = household
    and p.left_at < now() - interval '1 day'
    and (
      p.left_at < now() - interval '30 days'
      or (
        exists (select 1 from public.trips t where t.id = p.trip_id)
        and not exists (
          select 1 from public.deleted_plans d
          where d.id = p.activity_id
            and d.space_id = p.space_id
            and d.deleted_at <= p.left_at
        )
      )
    )
$$;
