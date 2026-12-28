-- Which pocket or compartment of its bag an item is in.

alter table public.packing_items
  add column pocket text check (length(pocket) between 1 and 40);
