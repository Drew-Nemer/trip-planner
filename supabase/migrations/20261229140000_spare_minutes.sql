-- How much time to leave to spare on the way to a plan, when the traveller
-- wants another amount than the app would leave for how they travel.
--
-- Additive: empty for every plan there is, which means "what suits the way".

alter table public.activities
  add column spare_minutes smallint
    check (spare_minutes between 0 and 720);
