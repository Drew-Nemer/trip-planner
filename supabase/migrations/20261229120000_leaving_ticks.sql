-- What has been ticked off on a day of leaving a place: a spot in the room
-- that was looked at, a thing that is back in the bag, or a step of the
-- journey that was reached.
--
-- One row for each tick, so two people ticking on two phones never overwrite
-- each other, and a tick is taken back by deleting its row. A trip has one
-- day of leaving for each place, and each day starts with no ticks.
--
-- Leaving home and going home keep their ticks for things where they are, on
-- `packing_items`. Only a move in the middle of a trip keeps them here.
--
-- Additive: a new table, nothing existing changes.

create table public.leaving_ticks (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null,
  trip_id uuid not null,
  leave_on date not null,
  -- A spot in the room. The app holds the list.
  place text check (length(place) between 1 and 20),
  item_id uuid,
  -- A step of getting there, such as "on board", and the plan it is part of.
  plan_id uuid,
  step text check (length(step) between 1 and 20),
  created_at timestamptz not null default now(),
  foreign key (trip_id, space_id) references public.trips (id, space_id) on delete cascade,
  foreign key (item_id, space_id) references public.packing_items (id, space_id) on delete cascade,
  foreign key (plan_id, space_id) references public.activities (id, space_id) on delete cascade,
  check (num_nonnulls(place, item_id, plan_id) = 1),
  check ((plan_id is null) = (step is null)),
  -- Ticking what is ticked already changes nothing.
  unique nulls not distinct (trip_id, leave_on, place, item_id, plan_id, step)
);

create index leaving_ticks_space_idx on public.leaving_ticks (space_id);
create index leaving_ticks_item_idx on public.leaving_ticks (item_id, space_id);
create index leaving_ticks_plan_idx on public.leaving_ticks (plan_id, space_id);

alter table public.leaving_ticks enable row level security;
grant select, insert, update, delete on public.leaving_ticks to anon, authenticated;
revoke truncate, references, trigger on public.leaving_ticks from anon, authenticated;
create policy "space members" on public.leaving_ticks
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));
