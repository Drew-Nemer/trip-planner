# History

See what happened with a trip: what was changed, when, and by whom. Release 1,
beside [Past trips](past-trips.md). A short idea for now. What exactly it should
track is still open.

## Why

Drew asked for it on December 30, 2026, as something for later. Two wishes can be
behind the word, and they lead to different things:

- **The history of one trip while it is planned.** "Wasn't dinner at 7?" With two
  people planning, a changed hour looks like a mistake when nobody says who
  changed it. Undo helps only right after a change.
- **The history of all trips.** Where someone has been, where they stayed, what
  they packed and never used. That is what [Past trips](past-trips.md) is about.

This page is about the first one.

## What it would do

- **On a plan:** one quiet line, "Moved from 7 to 8 PM, yesterday". A tap shows
  the earlier changes of that plan, and one of them can be brought back.
- **For a trip:** a list of the last changes, newest first, reached from the trip's
  menu. Never a number that asks to be looked at.
- **Packing stays out** unless someone misses it. A hundred ticks would bury the
  three changes that matter.

## What exists already

- `src/features/copies/`: a copy of a household once a day and before something is
  deleted, kept for 30 days. Two copies can be compared, but that shows only
  what differs from one day to the next, not who did it or in which order.
- Undo, right after a change. It is gone once the page is left.
- Nothing in the database says who changed a plan, or when. A household opened by
  its private link doesn't know which person is holding the phone.

## Open questions

- **Drew:** which of the two is meant, who changed what in a trip, or a record of
  all trips? Or both?
- **Drew:** is it for finding a mistake, or for knowing who did it? The second needs
  each person to say who they are.
- How long is it kept? Copies and the records of taps go after 30 days.
- It holds names and places, so it needs the same protection as the trip itself,
  and it goes when the trip is deleted.

## First step

No new screen. Write down each change of a plan's name, day, hour and place in
one new table, with the old and the new value. After one trip, look at whether
anyone would have needed it.

## Done when

Someone who finds a changed hour sees in two taps what it was before, and can
bring it back.
