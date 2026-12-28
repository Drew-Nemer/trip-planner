-- Getting there and getting in.
--
-- Not every plan is reached by car. A plan can say how it is reached and
-- carry two times the traveller has locked in: how long the journey takes
-- and when to leave. Locked values replace the app's own road estimate.
-- A trip names the usual way of getting around, so a weekend without a car
-- is set once and not on every plan.
--
-- A plan can also say what it takes to get in (a lift ticket, a pass, ID)
-- and whether that is in hand.

alter table public.activities
  add column travel_mode text
    check (travel_mode in ('drive', 'ride', 'shuttle', 'bus', 'train', 'plane', 'ferry', 'walk')),
  add column travel_minutes integer check (travel_minutes between 0 and 1440),
  add column leave_at time,
  add column entry text check (length(entry) between 1 and 120),
  add column entry_ready boolean not null default false;

alter table public.trips
  add column travel_mode text not null default 'drive'
    check (travel_mode in ('drive', 'ride', 'shuttle', 'bus', 'train', 'plane', 'ferry', 'walk'));
