# Learn from use

See where people really tap, and move the app to meet them. Release 1.

## Why

In some parks the paths are paved only after people have walked the grass,
because the worn lines show where a path belongs. They are called desire paths.
In the first real use, a tap on a plan opened the outfit when the wish was to
change the hour. That was not a wrong tap. It showed where changing the hour
belonged.

## What it would do

- **Record few things:** which screen, which button, and when someone turned back.
  Never words, names, places or where the phone is. It stays inside the app's own
  database.
- **Only with a yes.** Each person sees that it is on, and can switch it off.
- **Look for four signs:** turning back at once, tapping something that does
  nothing, going round in a circle to reach one thing, and a feature nobody opens.
- **Change one thing at a time,** then look again.

## What exists already

- The recording, for testers who said yes, is planned for this week's releases,
  after the fixes for tapping. A row in the profile's settings shows that it is on
  and turns it off, and every record goes by itself after 30 days.
- `e2e/first-time.spec.ts` sets up a first trip in a real browser and fails when
  that takes more taps than it should. Each path we learn can become a test like
  it.

## Open questions

- Are 30 days enough to compare one trip with the next, or should the counts stay
  after the records are gone?
- When there are more testers: who may see it, and how is the question worded for
  someone who doesn't know us?

## First step

After the first trip, list the five places where people turned back most, with
one proposed change for each. Ask the person too: "Where did you get lost?" The
numbers say where, and only a person can say why.

## Done when

The most common jobs (change an hour, find the hotel, tick off a packed thing)
each take no more than three taps, and nobody turns back on the way.
