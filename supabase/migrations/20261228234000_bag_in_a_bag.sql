-- A bag inside another bag, for one trip: a zip bag, a packing cube or a
-- toiletry bag that lies in the suitcase, or a garment bag folded into it.
--
-- The same bag can travel on its own on the next trip, so this is kept with
-- the trip and not on the bag. What is in the inner bag keeps pointing at the
-- inner bag. When the outer bag leaves the trip, the inner one stays on it by
-- itself. The app keeps it to one level: a bag that has bags in it is not put
-- in another.
--
-- Additive: empty for every bag there is, which means what it means today.
-- The existing access rules on the table cover the new column.

alter table public.trip_bags
  add column inside uuid,
  add constraint trip_bags_inside_fkey
    foreign key (trip_id, inside) references public.trip_bags (trip_id, bag_id)
    on delete set null (inside),
  add constraint trip_bags_not_in_itself check (inside <> bag_id);
