-- A second set of ticks for the way home.
--
-- `packing_items.packed` is the way out and stays exactly as it is. Packing to
-- go home is ticked in its own column, so starting it never clears what was
-- packed on the way out, and going back to the first list finds it untouched.
--
-- Additive: nothing is dropped, changed or filled in. The existing access
-- rules on both tables cover the new columns.

alter table public.packing_items
  -- How the thing was accounted for on the way home. Null means not yet.
  -- "packed" is a tick; the others are for the last look round the room.
  add column home text
    check (home in ('packed', 'used_up', 'left', 'worn')),
  add column home_at timestamptz;

alter table public.trips
  -- Set while the household is packing to go home, null for the way out.
  add column repacking_since timestamptz;
