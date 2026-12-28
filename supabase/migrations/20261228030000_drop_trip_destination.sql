-- A trip's places now live in `stops`. This runs as its own step so the
-- column can be dropped after the app version that reads stops is live:
-- trips created in between are carried over first.

insert into public.stops (space_id, trip_id, place, arrive_on)
select t.space_id, t.id, t.destination, t.start_date
from public.trips t
where t.destination is not null
  and not exists (select 1 from public.stops s where s.trip_id = t.id);

alter table public.trips drop column destination;
