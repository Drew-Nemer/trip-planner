# Reminder test

A temporary page for trying reminders on a real iPhone before the trip planner
promises any. It is not part of the app. Nothing here reads or writes the app's
database, and nothing in `src/` uses it. Delete this folder, and its Vercel
project, once reminders have joined the app.

## What it answers

The same reminder is set two ways, due at the same minute, and the person
holding the phone says what showed up:

- a notification sent by this page (Web Push to a Home Screen web app), and
- an alert carried by a calendar the phone subscribes to, the way the trip
  planner's own calendar would reach it.

Two rounds that matter, phone locked and airplane mode, then Do Not Disturb if
there is time. If a calendar alert never comes, the page asks about the
calendar's alert setting. One last alert, an hour out, shows how fresh the
phone's copy of the calendar was.

The page shows one step at a time, with one button and what to expect next, and
keeps its place when closed. On anything but an iPhone it only shows a code to
scan. "Copy results" puts the answers on the clipboard and into the function
log.

## Found so far

A link to a single `.ics` file does nothing from a web app on the Home Screen:
no Calendar, no message. The first version of this test had one, and
[others report the same](https://developer.apple.com/forums/thread/744029). So
the app should only ever offer the `webcal://` subscription, which does reach
Calendar, and never "add this one event" as a file.

## How it is put together

- `public/` is a plain page: no framework, no build step. `app.js` works out
  which screen to show from what has been answered so far.
- `api/push.js` sends one notification. For a round it answers at once and
  holds the send until the due time (up to four and a half minutes), so
  anything late is the delivery and not a timer. There is no database and
  nothing is stored.
- `api/feed.js` writes the test calendar (`lib/ics.js`), served as
  `/reminders.ics`.
- `public/calendar.ics` answers at the first version's address with a calendar
  that has no alerts, so a copy left on a phone goes quiet.
- `api/setup.js` hands the page the public key and the times. `api/result.js`
  logs results.

It runs as its own Vercel project with this folder as the root directory.

## Settings

Two environment variables, a VAPID key pair (the keys a push service uses to
know who is sending):

- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY` (secret: only in the host's settings, never in the repo)

Make a pair with `node -e "import('web-push').then(w => console.log(w.generateVAPIDKeys()))"`.
Without them the page still runs, and the test can carry on with the calendar
alerts only.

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
