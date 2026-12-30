# Tripkit

A trip planner for people who would rather not fill in forms. Type what you
are bringing, what you are doing and what you are wearing, in any order, and
the app sorts it out: it files packing items into categories, reads times and
kinds of plan from what you typed, and lays outfits out head to toe with a
note of what is still to pack.

## What it does

- **Stops**: a trip can pass through several places. Each stop needs only a
  name and an arrival day; it lasts until the next one. The plan is grouped by
  stop and each stretch shows that place's weather.
- **Plan**: a day-by-day itinerary. `Dinner 7pm` becomes a timed meal;
  `sushi?` becomes a "maybe" you can pick later. Every plan gets a Google Maps
  link, looked up by name in that day's town when no address is typed. Stays,
  confirmation numbers and directions live on each plan.
- **Packing**: `3 socks, charger, toothbrush` adds three categorized items.
  Every item is tagged with whose it is, and "Each of us" gives everyone their
  own. Bags, progress, and one tap to repack for the way home.
- **Outfits**: named outfits built from the packing list, grouped by person.
  New pieces are added to packing automatically. A plan can hold any number of
  outfits, one per person or a few options, chosen from the plan itself. Each
  outfit has a dressing screen: the look stays on top while you browse your
  things by part of the body and tap pieces on and off.
- **To-dos**: the short list of things to sort out before leaving.

No account is needed. Each household gets a private link, and anyone with
the link can plan together. Signing in with Google is optional: it saves the
household to the account, so its owner can get back in from any device
without keeping the link. The link stays the only thing that opens a
household; an account just remembers which links its owner has used.

## What comes next

Ideas for future releases, one page each with the reason, what exists already and
a first step: [docs/future](docs/future/README.md).

## How it is built

- [Next.js](https://nextjs.org) App Router with Server Components and Server
  Functions. No client-side data layer.
- [Supabase](https://supabase.com) Postgres. Every table has row level
  security tied to the household's private key, which the server sends as a
  request header (see `supabase/migrations`).
- Tailwind CSS, Biome for linting and formatting.

Code is grouped by feature under `src/features` (itinerary, stops, packing,
outfits, todos, trips, spaces, accounts). Each feature keeps its queries,
actions and components together; shared pieces live in `src/components` and `src/lib`.

## Run it yourself

1. Create a Supabase project and run the SQL files in `supabase/migrations`
   in order.
2. Copy `.env.example` to `.env.local` and fill in the project URL and
   publishable key.
3. `npm install`, then `npm run dev`.

Sign-in with Google is optional and needs no extra environment variable. In
Supabase, switch on the Google provider under Authentication (the client ID
and secret come from a Google Cloud OAuth client whose redirect URI is the
project's `/auth/v1/callback`), set the Site URL to where the app lives, and
add `<that address>/auth/callback` to the redirect URLs. Until that is done
the app shows no sign-in button and works by private link alone.

Reading booking emails from Gmail is optional too, and separate from signing
in. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (see `.env.example`)
and a "Check my Gmail" button appears beside pasting a confirmation. Each
check asks Google for a one-time, read-only pass, searches only for likely
booking emails, runs them through the same reader as a pasted confirmation,
and shows the plans it found to accept or leave out. A plan keeps the link
that opens its booking when the email has one that says so. Booking emails
that could not be read are named by sender and subject, never dropped in
silence. No email and no pass is stored. While the Google app is in
"Testing", only the test users listed in Google Cloud can use it.

Checks: `npm run typecheck`, `npx biome check .`, `npm run build`.

`npm run test:e2e` sets up a first trip in real browsers, from the start page
to an invite that a second person opens, and fails when that takes more taps
than it should. It needs a build, Docker, the browsers
(`npx playwright install chromium webkit`) and `DATABASE_URL` set to an empty
scratch database that asks for no password. See `e2e/serve.sh`.
