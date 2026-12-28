-- What someone changed about how a piece is drawn, such as
-- { "neck": "v", "color": "#232f4c" }. It belongs to the piece, so a change
-- shows in every outfit it is worn in and on the packing list. Null means the
-- drawing follows the piece's name. How it is worn in one outfit stays in
-- outfit_items.cut. Kept as JSON because the drawing code owns its shape.
alter table public.packing_items
  add column look jsonb
    check (
      look is null
      or (jsonb_typeof(look) = 'object' and length(look::text) <= 2000)
    );
