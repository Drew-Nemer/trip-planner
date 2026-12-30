-- Stops: the places a trip passes through, in order. A weekend away has one;
-- a trip through Italy, Barcelona and Paris has three.
--
-- A stop lasts from the day of arrival until the next stop's arrival, so one
-- date per stop is enough and stops can never overlap or leave a gap.

create table public.stops (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces (id) on delete cascade,
  trip_id uuid not null,
  place text not null check (length(place) between 1 and 120),
  arrive_on date not null,
  created_at timestamptz not null default now(),
  foreign key (trip_id, space_id) references public.trips (id, space_id) on delete cascade
);

create index stops_trip_idx on public.stops (trip_id, space_id, arrive_on);
create index stops_space_idx on public.stops (space_id);

alter table public.stops enable row level security;
grant select, insert, update, delete on public.stops to anon, authenticated;
create policy "space members" on public.stops
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));

-- Every trip that already names a destination starts with it as its one stop.
insert into public.stops (space_id, trip_id, place, arrive_on)
select space_id, id, destination, start_date
from public.trips
where destination is not null;
