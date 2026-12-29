-- The scenery someone picked by hand, for the whole trip or for one of its
-- places. Empty means that the app picks it from the place and the plans, as
-- it does today. A name the app does not know counts as empty.
alter table public.trips
  add column scenery text check (length(scenery) between 1 and 40);
alter table public.stops
  add column scenery text check (length(scenery) between 1 and 40);
