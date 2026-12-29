-- The shape of the road between two places, so that the map in the app draws
-- the way along the streets and not across the fields. It comes from the same
-- answer of the routing service as the minutes.
--
-- Additive: empty for every drive known so far. Until it is filled in, the
-- map draws a gentle curve between the two places instead.

alter table public.travel_legs
  -- An encoded polyline with five decimals, simplified by the service. Most
  -- take a few hundred characters.
  add column path text check (length(path) <= 20000);
