-- Travel time. A plan's place on the map is looked up once and kept on the
-- plan; the drive between two points is asked for once and kept here. Both
-- come from free public services that ask to be called sparingly.

alter table public.activities
  add column lat double precision check (lat between -90 and 90),
  add column lon double precision check (lon between -180 and 180),
  -- What was searched for. Tells an edited address from one already looked
  -- up, including one that could not be found.
  add column located_as text;

alter table public.trips
  add column get_ready_minutes integer not null default 45
    check (get_ready_minutes between 0 and 240);

create table public.travel_legs (
  space_id uuid not null references public.spaces (id) on delete cascade,
  -- "44.4654,-72.6874": latitude and longitude to four places, about ten metres.
  origin text not null,
  destination text not null,
  minutes integer not null check (minutes >= 0),
  meters integer not null check (meters >= 0),
  created_at timestamptz not null default now(),
  primary key (space_id, origin, destination)
);

alter table public.travel_legs enable row level security;
grant select, insert, update, delete on public.travel_legs to anon, authenticated;
create policy "space members" on public.travel_legs
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));
