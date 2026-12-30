# Setting up a trip

A new trip leads from nothing to a first plan, a bed and a way home, in whatever
order suits the person. Release 2.

## Why

On first opening it was not clear what to put in, or where to begin. Many things
the app can do were never found, because they sit behind menus. There is an order
that makes a trip easier to put together (how you get there, where you sleep, how
you get home, then what you do), and nobody was told.

## What it would do

- **Ask one thing at a time, fitted to the trip.** A day out has no hotel. A
  journey through three towns has three.
- **Let everyone start where they like.** Someone who begins with outfits or
  packing is not sent back to plans.
- **Skip, always.** Skipping is remembered, and nothing is marked as overdue.
- **Offer what is hidden when it fits**, one thing at a time: tickets after a
  booking, a look after a dinner, the map after the first few places.
- **Ask about bags and activities**, and suggest a first packing list from the
  answers (B7).
- **Start as a wish** (B8): a name and a list of things you would like to do, with
  no dates. Once there are dates, the list becomes the shelf of ideas and nothing
  is typed twice.
- **Say how long the trip wants to be** (B9): "about 4 easy days, or 3 full ones",
  from the wishes and the way between them. A guess, never a rule.

## What exists already

- `src/features/first-look/new-trip.tsx` and `src/features/welcome/`: making a
  trip, and who comes along.
- `src/features/next-step/`: works out what is still missing and in which order.
  This week only the step from finished plans into packing goes live (F26, B10).
- **The full version is built but held back.** It asks for the way there, a bed
  for each night, the way between places and the way home, and then offers one
  feature each time a trip is opened. All steps worked in Chromium on made-up
  trips. Not looked at: the offers. Not tried: an iPhone or Safari. It is kept as
  `guide/order-of-steps/full-line.patch` in the files of the Claude project, and
  applies on commit `8456d3ba`.
- `src/features/shelf/`: the shelf of ideas that wishes would turn into.
- `src/features/guide/`: the tour, coach marks and how-tos.

## Open questions

- It asks for plans first. What is the way in for someone who starts with outfits
  or packing?
- How does it sit with the opening question of the [assistant](assistant.md)?
  They should be one thing, not two.
- A trip without dates: which screens can show it? Today every trip has a first
  and a last day.

## First step

Bring the held-back version onto the current code and put a choice in front of
it: plans, outfits or packing. Then let one person who has never seen the app set
up a trip, and only watch.

## Done when

Someone new has a plan, a bed and a way home in the app within five minutes,
without help, and someone who starts with packing never feels sent back.
