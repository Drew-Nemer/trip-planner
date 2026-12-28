-- The drawing choices a person corrected for one piece in one outfit, such as
-- { "length": "midi", "neck": "v" }. Null means the figure decides from the
-- piece's name. Kept as JSON because the drawing code owns its shape.
alter table public.outfit_items
  add column cut jsonb
    check (cut is null or jsonb_typeof(cut) = 'object');
