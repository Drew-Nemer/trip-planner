-- Two things a plan can say about itself.
--
-- 1. That it happens where they are staying, or at home. The plan then keeps
--    no address of its own: the app reads it from the stay for that night, or
--    from the household's home. A changed hotel or address changes every plan
--    that points to it. Picking another place on one plan clears this for
--    that plan alone.
--
-- 2. Until when its booking can still be cancelled for free. Two columns,
--    because many places give a day and no hour. The hour means nothing
--    without the day.
--
-- Additive: every plan there is has none of these. The existing access rules
-- on the table cover the new columns.

alter table public.activities
  add column goes_to text check (goes_to in ('stay', 'home')),
  add column cancel_day date,
  add column cancel_time time;
