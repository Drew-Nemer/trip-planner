# Past trips

A trip that is over stays as a short record on the profile, and the next one can
start from it. Release 1.

## Why

Once a trip ends, everything in it is still useful: the hotel worth going back
to, what was packed and never worn, the dinner that was good. Today the profile
lists past trips by name, and a tap opens the old plan as it was. Nobody
wants to read a whole plan again to remember one hotel.

## What it would do

- **A summary that writes itself** (H6): where, when, with whom, where you stayed,
  what you did, what you wore. One page, no forms, nothing to fill in.
- **One or two things to keep, if you like:** a favorite, a photo, "would go
  again". Never asked for more than once.
- **Start the next trip from this one** (B6): built, see below. Whole looks don't
  come along yet, only the clothes in them.
- **What was packed and never used**, as a quiet hint for the next list.

## What exists already

- `src/features/trips/from-old/`: "Or start from an old trip" on "Where to?".
  Things and bags come along until somebody says no; what was used up, left
  home, left behind or given away does not, and hotels and places are asked
  for. All but the first hotel wait as ideas, and the new trip says so.
  Nothing arrives ticked. Old dates, times, booking numbers and costs never
  come along. The old trip is only read.
- `src/features/packing/pick/`: the panel things are picked in. It saves nothing,
  so other lists can use it.
- `src/features/profile/past-trips.tsx`: the list on the profile.
- A page that tells a whole trip on one screen (C41) was built and taken out again,
  because it repeated the calendar. It stands in the history of
  [pull request 143](https://github.com/Drew-Nemer/trip-planner/pull/143) at
  `9ea2de6b`. For a trip that is over, it could say what was.
- `src/features/stay/`: the profile of a place to stay (C40), also this week.
- `src/features/packing/suggest/read.ts` already looks at earlier trips for what
  someone usually takes.
- `src/features/copies/`: daily copies of a household, kept for 30 days.

## Open questions

- **Drew:** which three things would you want to see first about a trip from a
  year ago?
- Plans that were skipped, or changed on the day: show what was planned, or what
  happened? Nobody should have to keep the app up to date on a holiday.
- Does everyone on the trip see the same summary?

## First step

For a trip that is over, open that page instead of the first day. Take out
everything that asks for something. Try it on the first real trip.

## Done when

Someone finds the name of a hotel from an earlier trip in two taps from the
profile. Starting a new trip with it works from "Where to?".
