-- Detail for dressing up: a piece's size and where it is worn when its name
-- alone does not say ("Docs" are shoes), and when an outfit is worn even if
-- no plan is attached ("Saturday daytime").

alter table public.packing_items
  add column size text check (length(size) <= 20),
  add column slot text check (
    slot in (
      'beauty', 'layer', 'dress', 'top', 'bottom', 'under', 'shoes', 'bag',
      'accessory', 'extra'
    )
  );

alter table public.outfits
  add column day date,
  add column time_of_day text
    check (time_of_day in ('morning', 'daytime', 'afternoon', 'evening', 'travel'));
