# Tripkit

A trip planner for people who would rather not fill in forms. Type what you
are bringing, what you are doing and what you are wearing, in any order, and
the app sorts it out: it files packing items into categories, reads times and
kinds of plan from what you typed, and lays outfits out head to toe with a
note of what is still to pack.

## What it does

- **Plan**: a day-by-day itinerary. `Dinner 7pm` becomes a timed meal;
  `sushi?` becomes a "maybe" you can pick later. Stays, confirmation numbers,
  map and directions links live on each plan.
- **Packing**: `3 socks, charger, toothbrush` adds three categorized items.
  Per-person lists, bags, progress, and one tap to repack for the way home.
- **Outfits**: named outfits built from the packing list. New pieces are added
  to packing automatically. Attach outfits to plans, keep styling notes and
  inspiration links.
- **To-dos**: the short list of things to sort out before leaving.

There are no accounts. Each household gets a private link, and anyone with
the link can plan together.

## How it is built

- [Next.js](https://nextjs.org) App Router with Server Components and Server
  Functions. No client-side data layer.
- [Supabase](https://supabase.com) Postgres. Every table has row level
  security tied to the household's private key, which the server sends as a
  request header (see `supabase/migrations`).
- Tailwind CSS, Biome for linting and formatting.

Code is grouped by feature under `src/features` (itinerary, packing, outfits,
todos, trips, spaces). Each feature keeps its queries, actions and components
together; shared pieces live in `src/components` and `src/lib`.

## Run it yourself

1. Create a Supabase project and run the SQL files in `supabase/migrations`
   in order.
2. Copy `.env.example` to `.env.local` and fill in the project URL and
   publishable key.
3. `npm install`, then `npm run dev`.

Checks: `npm run typecheck`, `npx biome check .`, `npm run build`.
