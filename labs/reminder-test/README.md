# Reminder test

A temporary page for trying reminders on a real iPhone before the trip planner
promises any. It is not part of the app. Nothing here reads or writes the app's
database, and nothing in `src/` uses it. Delete this folder, and its Vercel
project, once reminders have joined the app.

## What it answers

Does a reminder from a Home Screen web app show up on a locked iPhone, and can
the app tell by itself whether it did? One button turns reminders on and sends
a test 20 seconds later. The person locks the phone and taps the notification
when it lights up. That tap is the proof that it arrived. The page then asks
one thing it cannot see for itself: whether the words showed on the locked
screen, or only the app's name.

It is also a sketch of how the trip planner would do it: one button, a test
straight away, and a status line that always says "On and working" or "Off,
because…" with the setting to change.

If the test isn't tapped, the page asks whether it showed up, then says which
settings to check: different ones if it reached the phone and was hidden than
if it never arrived.

## Found so far

- On 2026-12-28 a test reached a locked iPhone on iOS 27.2 half a second after
  it was due. The phone noted the arrival and the tap.
- "Reminders are working" was no description of anything. The title alone has
  to say what to do and when, so the test now reads like a real reminder.
- An iPhone with Face ID hides a notification's words until it recognizes its
  owner, unless Show Previews is set to Always. All it shows then is the app's
  name and "Notification". A web page cannot see that setting, so it has to ask.
- A link to a single `.ics` file does nothing from a web app on the Home
  Screen: no Calendar, no message. The first version of this test had one, and
  [others report the same](https://developer.apple.com/forums/thread/744029).
  A `webcal://` subscription does reach Calendar.
- The first two versions also tested alerts carried by a subscribed calendar.
  That took too many steps in too many places, and the page could not see
  whether an alert had come. Drew found it hard to set up and hard to tell if
  it worked, so this version tests notifications only. Whether a subscribed
  calendar keeps its alerts is still not proven. The code for it is in this
  folder's history, before the commit that added this note.

## How it is put together

- `public/` is a plain page: no framework, no build step. `app.js` works out
  which screen to show from the last test sent.
- `public/sw.js` shows each notification and notes when it arrived and when it
  was tapped. The page reads those notes.
- `api/push.js` sends one notification. It answers at once and holds the send
  for the wait. There is no database and nothing is stored.
- `api/setup.js` hands the page the public key. `api/result.js` logs how a test
  went.
- `public/calendar.ics` answers at both earlier calendar addresses with a
  calendar that has no alerts, so a copy left on a phone goes quiet.

It runs as its own Vercel project with this folder as the root directory.

## Settings

One environment variable, the private half of a VAPID key pair (the keys a push
service uses to know who is sending). The public half is worked out from it.

- `VAPID_PRIVATE_KEY` (secret: only in the host's settings, never in the repo)

`/keys/#team/project` makes a new one in the browser and opens the host's form
with the name filled in. That page is allowed to load its own files and nothing
else, so it can't send the key anywhere. The trip planner's own key is made
there too. Without a key the test page opens but says it can't turn reminders
on.

## Run it here

```
npm install
VAPID_PRIVATE_KEY=... npm run dev   # http://localhost:3210
npm run check                                            # sending, end to end, against a stand-in push service
```

The unit tests (`lib/*.test.js`) run with the main suite: `npx vitest run labs`
from the repository root.

## What a computer cannot show

Whether the notification lights up a real locked iPhone, and whether iOS runs
the background script and reports the tap. Those need the phone.

## Borrowed code

`web-push` (MPL-2.0) and `@vercel/functions` (Apache-2.0), both used as
published and unchanged.
