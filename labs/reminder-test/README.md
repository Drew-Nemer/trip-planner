# Reminder test

A temporary page for trying reminders on a real iPhone before the trip planner
promises any. It is not part of the app. Nothing here reads or writes the app's
database, and nothing in `src/` uses it. Delete this folder, and its Vercel
project, once reminders have joined the app.

## What it answers

The same reminder is set two ways, due three minutes later, and the person
holding the phone says what showed up:

- a notification sent by this page (Web Push to a Home Screen web app), and
- an alert carried by a calendar event, added from a one-off `.ics` file.

Four rounds: phone locked, airplane mode, Do Not Disturb, silent mode. A fifth
part subscribes Calendar to a small feed with three alerts (5, 30 and 90
minutes out), to see whether alerts survive a subscription and how often the
phone asks for a fresh copy.

"Copy results" puts the answers on the clipboard and into the function log.

## How it is put together

- `public/` is a plain page: no framework, no build step.
- `api/push.js` sends one notification. For a round it answers at once and
  holds the send until the due time (up to four minutes), so anything late is
  the delivery and not a timer. There is no database and nothing is stored.
- `api/alert.js` and `api/feed.js` write the calendar files (`lib/ics.js`).
- `api/setup.js` hands the page the public key. `api/result.js` logs results.

It runs as its own Vercel project with this folder as the root directory.

## Settings

Two environment variables, a VAPID key pair (the keys a push service uses to
know who is sending):

- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY` (secret: only in the host's settings, never in the repo)

Make a pair with `node -e "import('web-push').then(w => console.log(w.generateVAPIDKeys()))"`.
Without them the page still runs and tries the calendar alerts only.

## Run it here

```
npm install
VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... npm run dev   # http://localhost:3210
npm run check                                            # sending, end to end, against a stand-in push service
```

The unit tests (`lib/*.test.js`) run with the main suite: `npx vitest run labs`
from the repository root.

## What a computer cannot show

Whether a notification arrives when the phone is locked, offline, silenced or
in a Focus, and whether Calendar keeps alerts on a subscribed calendar. Those
need the iPhone.

## Borrowed code

`web-push` (MPL-2.0) and `@vercel/functions` (Apache-2.0), both used as
published and unchanged.
