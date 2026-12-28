-- Things picked up on the trip, such as souvenirs and gifts.
--
-- They are only on the list for going home. For the way there they are not on
-- the list at all, so they never show up as something left unpacked.
--
-- Additive: every row there is stays on both lists. The existing access rules
-- on the table cover the new column.

alter table public.packing_items
  add column home_only boolean not null default false;
