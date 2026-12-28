-- Where a household's trips start from, for the first drive of a trip and
-- when to leave. Kept on the space, so the rules that already guard it apply:
-- only requests carrying the household's key can read or change it.
alter table public.spaces
  add column home text check (length(home) between 1 and 200),
  add column home_lat double precision check (home_lat between -90 and 90),
  add column home_lon double precision check (home_lon between -180 and 180),
  -- What was searched for. Tells a new address from one already looked up.
  add column home_located_as text;
