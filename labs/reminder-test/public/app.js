// The reminder test, one screen at a time. It turns on this app's
// notifications, adds one test calendar, then sets the same reminder both ways
// for a locked phone and for airplane mode, and asks what showed up. Answers
// stay on the phone until they are copied.
//
// `state` holds only what the tester has done. `screenNow` works out which
// screen that leads to, so closing the app or going back never loses the place.

const STORE = "reminder-test-v2";
const ARRIVALS = "arrivals";
const CALENDAR = "Trip reminder test";
const OLD_CALENDAR = "Reminder test calendar";
const MINUTE = 60_000;
/** The least time to put the phone into the round's state before it is due. */
const LEAD = 50_000;
/** With no calendar in play a round is simply due this long after it starts. */
const PUSH_ONLY_WAIT = 3 * MINUTE;
/** After the due time, how long to wait before asking what showed up. */
const SETTLE = 8000;

const ON_TIME = ["On time", "Late", "It never came"];

/** The rounds, in the order they are done. The questions are asked in order. */
const ROUNDS = [
  {
    key: "locked",
    name: "Phone locked",
    title: "Next: your phone locked",
    intro: "This is the everyday case.",
    now: "Lock your phone now",
    how: "Press the side button and put the phone down.",
    asks: [
      { of: "app", options: ON_TIME },
      { of: "calendar", options: ON_TIME },
    ],
  },
  {
    key: "airplane",
    name: "Airplane mode",
    title: "Next: airplane mode",
    intro:
      "This stands in for no signal on the mountain. Don't turn it on yet: tap the button first.",
    now: "Turn on airplane mode, then lock your phone",
    how: "Swipe down from the top right corner and tap the airplane. Check that Wi-Fi goes off too.",
    asks: [
      {
        of: "calendar",
        options: ON_TIME,
        first: "Leave airplane mode on for this question.",
      },
      {
        of: "app",
        options: [
          "During airplane mode",
          "After I turned it off",
          "It never came",
        ],
        first: "Now turn airplane mode off, and wait a few seconds.",
      },
    ],
  },
  {
    key: "dnd",
    name: "Do Not Disturb",
    optional: true,
    title: "Last one: Do Not Disturb",
    intro: "Don't turn it on yet: tap the button first.",
    now: "Turn on Do Not Disturb, then lock your phone",
    how: "Swipe down from the top right corner, then tap Focus and Do Not Disturb.",
    asks: [
      {
        of: "app",
        options: ["It lit up the screen", "Only in the list", "It never came"],
      },
      {
        of: "calendar",
        options: ["It lit up the screen", "Only in the list", "It never came"],
      },
    ],
  },
];

const root = document.getElementById("app");
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const isApplePhone =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isMac = !isApplePhone && /Mac/.test(navigator.userAgent);
const onHomeScreen =
  navigator.standalone === true ||
  matchMedia("(display-mode: standalone)").matches;
const canNotify =
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

const EMPTY = {
  cleared: false,
  /** The first notification; `accepted` is false when it was skipped. */
  hello: null,
  feed: null,
  /** What the tester found in the calendar's settings, if no alert came. */
  setting: null,
  rounds: {},
  /** Whether to do the optional round. */
  extra: null,
  copied: false,
};

let { state, past } = load();
let setup = { publicKey: null, roundMinutes: [4, 8, 12], lastMinutes: 60 };
let setupProblem = false;
/** The button's work is under way. */
let busy = false;
/** Why the last tap did not work, in words for the tester. */
let problem = null;
/** Which screen is up, as `keyOf` names it. */
let shown = null;

function load() {
  const fresh = { state: structuredClone(EMPTY), past: [] };
  try {
    const kept = JSON.parse(localStorage.getItem(STORE) ?? "null");
    return kept
      ? { state: { ...fresh.state, ...kept.state }, past: kept.past ?? [] }
      : fresh;
  } catch {
    return fresh;
  }
}

function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify({ state, past }));
  } catch {
    // Private browsing: the answers last until the page closes.
  }
}

/** Adds the changes to the state, keeping the old one so "Go back" works. */
function move(changes) {
  past = [...past, state].slice(-30);
  state = { ...state, ...changes };
  problem = null;
  save();
  render();
}

// --- small helpers ---------------------------------------------------------

const esc = (text) =>
  String(text).replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );

const clock = (time) =>
  new Date(time).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

function countdown(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** A length of time in words: "2 s", "3 min 5 s". */
function span(ms) {
  const seconds = Math.round(Math.abs(ms) / 1000);
  if (seconds < 60) return `${seconds} s`;
  return `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}

const newId = (prefix) => `${prefix}-${Date.now().toString(36)}`;

/** A key written in web-safe base64, as the bytes the browser wants. */
function keyBytes(text) {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// --- which reminders are in play -------------------------------------------

const pushOn = () => state.hello?.accepted === true;
const calendarOn = () =>
  Boolean(state.feed?.added && state.feed.added !== "no");

/** The next calendar alert that no round has used and there is time to get ready for. */
function nextSlot() {
  const used = Object.values(state.rounds).map((round) => round.due);
  return setup.roundMinutes
    .map((minutes, index) => ({
      number: index + 1,
      due: state.feed.from + minutes * MINUTE,
    }))
    .find((slot) => !used.includes(slot.due) && slot.due - Date.now() >= LEAD);
}

const applies = (ask, round) =>
  ask.of === "app" ? round.push : round.calendar;

/** Tells one screen from the next, including the time a round is offered at. */
function keyOf({ name, def, ask }) {
  const due = name === "ready" && calendarOn() ? nextSlot()?.due : null;
  return [name, def?.key, ask?.of, due].join();
}

/** Which screen the tester is on, and what that screen is about. */
function screenNow() {
  if (!isApplePhone) return { name: "computer" };
  if (!onHomeScreen) return { name: "install" };
  if (!state.cleared) return { name: "clear" };
  if (!state.hello) return { name: "notify" };
  if (pushOn() && !state.hello.seen) return { name: "saw-first" };
  if (!state.feed) return { name: "subscribe" };
  if (!state.feed.added)
    return { name: state.feed.byHand ? "by-hand" : "did-it-add" };
  if (!pushOn() && !calendarOn()) return { name: "results" };

  for (const def of ROUNDS) {
    if (def.optional && state.extra !== "yes") continue;
    const round = state.rounds[def.key];
    if (!round) {
      if (calendarOn() && !nextSlot()) return { name: "new-times", def };
      return { name: "ready", def };
    }
    if (Date.now() < round.due + SETTLE) return { name: "wait", def, round };
    const ask = def.asks.find(
      (each) => applies(each, round) && !round.answers[each.of],
    );
    if (ask) return { name: "ask", def, round, ask };
    if (round.answers.calendar === "It never came" && !state.setting)
      return { name: "setting" };
  }
  if (state.extra === null && (!calendarOn() || nextSlot()))
    return { name: "offer" };
  return { name: state.copied ? "copied" : "results" };
}

// --- notifications ---------------------------------------------------------

async function subscription() {
  if (!setup.publicKey) throw new Error("The server has no push key yet.");
  const registration = await navigator.serviceWorker.ready;
  const key = keyBytes(setup.publicKey);
  let current = await registration.pushManager.getSubscription();
  const theirs = current?.options?.applicationServerKey;
  // A subscription made under an older key is no use to this server.
  if (theirs && String(new Uint8Array(theirs)) !== String(key)) {
    await current.unsubscribe();
    current = null;
  }
  current ??= await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: key,
  });
  return current.toJSON();
}

/** Asks the server to send this phone a notification, now or at `due`. */
async function sendPush(round, id, due) {
  try {
    const response = await fetch("/api/push", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subscription: await subscription(),
        round,
        id,
        due,
        timeZone,
      }),
    });
    const answer = await response.json().catch(() => ({}));
    return {
      ok: response.ok,
      status: answer.status ?? response.status,
      reason: answer.reason ?? answer.error ?? null,
    };
  } catch (error) {
    return { ok: false, status: null, reason: error.message };
  }
}

/** Runs a button's work with the button showing that it is busy. */
async function whileBusy(work) {
  busy = true;
  problem = null;
  render();
  try {
    return await work();
  } finally {
    busy = false;
  }
}

async function turnOn() {
  // Ask before anything else: Safari only shows the question right after a tap.
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    problem =
      "Notifications are blocked for this app. Open Settings, then Notifications, then Reminder test, and allow them. Then come back and tap the button again.";
    return render();
  }
  const id = newId("hello");
  const sentAt = Date.now();
  const sent = await whileBusy(() => sendPush("hello", id));
  if (!sent.ok) {
    problem = `That didn't work (${sent.status ?? "no answer"}). ${sent.reason ?? ""} Try once more. If it fails again, carry on without notifications and tell me.`;
    return render();
  }
  move({
    hello: {
      id,
      sentAt,
      accepted: true,
      status: sent.status,
      seen: null,
      arrivedAt: null,
    },
  });
}

// --- the test calendar -----------------------------------------------------

function feedPath(from) {
  const query = new URLSearchParams({ from, tz: timeZone });
  return `${location.host}/reminders.ics?${query}`;
}

/** Hands the calendar to the phone, then asks whether it worked. */
function subscribe() {
  // Whole minutes, so an alert is due at the time the page says.
  const from = Math.floor(Date.now() / MINUTE) * MINUTE;
  move({ feed: { from, added: null, byHand: false }, setting: null });
  location.href = `webcal://${feedPath(from)}`;
}

// --- rounds ----------------------------------------------------------------

async function startRound(def) {
  const slot = calendarOn() ? nextSlot() : null;
  if (calendarOn() && !slot) return render();
  const due = slot?.due ?? Date.now() + PUSH_ONLY_WAIT;
  const id = newId(def.key);
  const sent = pushOn()
    ? await whileBusy(() => sendPush(def.key, id, due))
    : null;
  move({
    rounds: {
      ...state.rounds,
      [def.key]: {
        id,
        due,
        calendar: slot?.number ?? null,
        push: sent?.ok === true,
        pushProblem: sent && !sent.ok ? (sent.reason ?? "no answer") : null,
        arrivedAt: null,
        answers: {},
      },
    },
  });
}

// --- when did each notification reach this phone? -------------------------

async function arrivedAt(id) {
  if (!("caches" in window)) return null;
  const cache = await caches.open(ARRIVALS);
  const kept = await cache.match(`/arrived/${id}`);
  return kept ? Number(await kept.text()) : null;
}

async function noteArrivals() {
  const waiting = [state.hello, ...Object.values(state.rounds)].filter(
    (sent) => sent?.id && sent.arrivedAt === null,
  );
  for (const sent of waiting) {
    const time = await arrivedAt(sent.id).catch(() => null);
    if (time) {
      sent.arrivedAt = time;
      save();
    }
  }
}

// --- results ---------------------------------------------------------------

function resultsText() {
  const { hello, feed, rounds, setting } = state;
  const lines = [
    `Reminder test results, ${new Date().toLocaleString()} (${timeZone})`,
    `Phone: ${navigator.userAgent}`,
    `Notifications: ${canNotify ? Notification.permission : "not available"}. Shows them without a script: ${"pushManager" in window ? "yes" : "no"}.`,
  ];
  if (!hello?.accepted) lines.push("First notification: skipped.");
  else {
    const logged = hello.arrivedAt
      ? `logged ${span(hello.arrivedAt - hello.sentAt)} after sending`
      : "arrival not logged";
    lines.push(
      `First notification: accepted (${hello.status}), ${logged}, seen: ${hello.seen ?? "no answer"}.`,
    );
  }
  if (feed)
    lines.push(
      `Test calendar: added = ${feed.added ?? "no answer"}, times from ${clock(feed.from)}.`,
    );
  for (const { key, name } of ROUNDS) {
    const round = rounds[key];
    if (!round) {
      lines.push(`${name}: not run.`);
      continue;
    }
    const logged = round.arrivedAt
      ? `logged ${span(round.arrivedAt - round.due)} ${round.arrivedAt < round.due ? "before" : "after"} due`
      : "arrival not logged";
    const app = round.push
      ? `${round.answers.app ?? "no answer"}, ${logged}`
      : `not sent${round.pushProblem ? ` (${round.pushProblem})` : ""}`;
    const calendar = round.calendar
      ? (round.answers.calendar ?? "no answer")
      : "not in play";
    lines.push(
      `${name} (due ${clock(round.due)}): app notification = ${app}; calendar alert = ${calendar}.`,
    );
  }
  if (setting) lines.push(`Calendar's alert setting: ${setting}.`);
  return lines.join("\n");
}

async function copyResults() {
  const text = resultsText();
  // A copy in the server's log too, in case the paste goes astray.
  fetch("/api/result", { method: "POST", body: text, keepalive: true }).catch(
    () => {},
  );
  if (await copyText(text)) return move({ copied: true });
  problem =
    "Your phone wouldn't copy by itself. Press and hold the text below, choose Select All, then Copy.";
  render();
}

// --- the screens -----------------------------------------------------------

const SHARE_ICON =
  '<svg class="share-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m0 0L8 7m4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';

const STEPS = 5;
const button = (action, label, value) =>
  `<button type="button" data-action="${action}"${value === undefined ? "" : ` data-value="${esc(value)}"`}${busy ? " disabled" : ""}>${busy ? "One moment…" : esc(label)}</button>`;
const link = (action, label, value) =>
  `<button type="button" class="link" data-action="${action}"${value === undefined ? "" : ` data-value="${esc(value)}"`}>${esc(label)}</button>`;
/** A question's answers: equal buttons, one tap moves on. */
const answers = (action, options) =>
  `<div class="answers">${options
    .map(
      (option) =>
        `<button type="button" class="plain" data-action="${action}" data-value="${esc(option)}">${esc(option)}</button>`,
    )
    .join("")}</div>`;
const list = (items) =>
  `<ol class="do">${items.map((item) => `<li>${item}</li>`).join("")}</ol>`;
const next = (html) =>
  `<div class="next"><h2>What you'll see next</h2><p>${html}</p></div>`;

const removeOnIphone = (name) => [
  "Open the <strong>Calendar</strong> app and tap the <strong>Calendars</strong> button.",
  `Tap the ⓘ beside <strong>${name}</strong>.`,
  "Scroll down, tap <strong>Unsubscribe</strong> (or Delete Calendar), and tap it again to confirm.",
];

/** Each screen: which step it belongs to, its title, and what it holds. */
const SCREENS = {
  computer: () => ({
    title: "Open this on your iPhone",
    body: `<p>You have it open on ${isMac ? "a Mac" : "a device that isn't an iPhone"}. The test only works on the iPhone.</p>
      <img class="scan" src="/open-on-iphone.svg" width="220" height="220" alt="Code that opens trip-reminder-test.vercel.app" />
      ${next("Point the iPhone's camera at the code and tap the yellow link. This page opens on the phone and takes it from there.")}
      <details>
        <summary>Added the first test calendar on this ${isMac ? "Mac" : "computer"}?</summary>
        <p>In the Calendar app, look in the list on the left. Hold Control, click <strong>${OLD_CALENDAR}</strong>, and choose <strong>Unsubscribe</strong>.</p>
      </details>`,
  }),

  install: () => ({
    title: "Put this page on your Home Screen",
    body: `${list([
      `Tap Share ${SHARE_ICON}. If you don't see it, tap the ••• button first.`,
      "Tap <strong>Add to Home Screen</strong>. Leave <strong>Open as Web App</strong> on, and tap <strong>Add</strong>.",
      "Open <strong>Reminder test</strong> from your Home Screen.",
    ])}
    ${next("The same page, opened as an app, with the first step. An iPhone only allows notifications from there.")}`,
  }),

  clear: () => ({
    step: 1,
    title: "Clear out the first test",
    body: `<p>You may have added a calendar called <strong>${OLD_CALENDAR}</strong> earlier. Remove it so its alerts don't get mixed up with the new ones.</p>
      ${list(removeOnIphone(OLD_CALENDAR))}
      ${button("cleared", "It's gone, or was never there")}`,
  }),

  notify: () =>
    canNotify && !setupProblem
      ? {
          step: 2,
          title: "Turn on notifications",
          body: `<p>This lets the test app send you a reminder.</p>
            ${button("turn-on", problem ? "Try again" : "Turn on notifications")}
            ${problem ? link("skip-notify", "Carry on without notifications") : next("Your iPhone asks if Reminder test may send you notifications. Tap <strong>Allow</strong>.")}`,
        }
      : {
          step: 2,
          title: "Notifications aren't available",
          body: `<p>${canNotify ? "The server didn't answer. Check your signal, then close this app and open it again." : "This phone doesn't offer them to web apps. They need iOS 16.4 or later."} Or carry on: the calendar half still works.</p>
            ${button("skip-notify", "Carry on without them")}`,
        },

  "saw-first": () => ({
    step: 2,
    title: "Did a notification just appear?",
    body: `<p>It is called <strong>App notification: first try</strong>. If you missed it, swipe down from the top of the screen to look in the list.</p>
      ${answers("saw-first", ["Yes, I saw it", "No, nothing"])}`,
  }),

  subscribe: () => ({
    step: 3,
    title: "Add the test calendar",
    body: `<p>This is how trip reminders would reach her: she adds the trip's calendar once, and the iPhone's own Calendar does the reminding.</p>
      ${button("subscribe", "Add the test calendar")}
      ${next(`The Calendar app opens and asks about <strong>${CALENDAR}</strong>. Say yes to it (Subscribe, Add or ✓). If it shows a switch for removing alerts, leave alerts <strong>on</strong>. Then come back to this app.`)}`,
  }),

  "did-it-add": () => ({
    step: 3,
    title: "Did Calendar add it?",
    body: `<p>Calendar should have opened and asked about <strong>${CALENDAR}</strong>.</p>
      ${answers("added", ["Yes, it's added"])}
      <div class="answers"><button type="button" class="plain" data-action="by-hand">No, nothing opened or it failed</button></div>`,
  }),

  "by-hand": () => ({
    step: 3,
    title: "Add it by hand instead",
    body: `${button("copy-address", state.feed.addressCopied ? "Copied. Copy it again" : "Copy the calendar's address")}
      ${list([
        "Open the <strong>Calendar</strong> app and tap the <strong>Calendars</strong> button.",
        "Tap <strong>Add Calendar</strong>, then <strong>Add Subscription Calendar</strong>.",
        "Paste the address, tap <strong>Find</strong> or Subscribe, then <strong>✓</strong> or Add.",
      ])}
      <h2>Did that work?</h2>
      ${answers("added", ["Yes, added by hand", "No"])}`,
  }),

  ready: ({ def }) => {
    const slot = calendarOn() ? nextSlot() : null;
    const what =
      slot && pushOn()
        ? "two reminders: one from this app and one from Calendar"
        : slot
          ? "a reminder from Calendar"
          : "a reminder from this app";
    return {
      step: 4,
      title: def.title,
      body: `<p>${esc(def.intro)}</p>
        <p>${slot ? `At <strong>${clock(slot.due)}</strong>` : "In three minutes"} your phone should get ${what}.</p>
        ${button("start", "I'm ready")}
        ${next("A countdown, and the one thing to do with your phone.")}`,
    };
  },

  "new-times": ({ def }) => ({
    step: 4,
    title: "The test times have run out",
    body: `<p>That's fine. Add the calendar once more to get new times, and we'll pick up at "${esc(def.name)}".</p>
      ${button("subscribe", "Add it with new times")}
      ${next(`Calendar asks about <strong>${CALENDAR}</strong> again. Say yes. You will have two with that name: remove both at the end.`)}`,
  }),

  wait: ({ def, round }) => {
    const names = [
      round.push &&
        `<strong>App notification: ${esc(def.name.toLowerCase())}</strong>`,
      round.calendar && `<strong>Calendar alert ${round.calendar}</strong>`,
    ].filter(Boolean);
    return {
      step: 4,
      title: def.now,
      body: `<p>${esc(def.how)}</p>
        <p class="countdown" data-until="${round.due}">${countdown(round.due - Date.now())}</p>
        ${round.pushProblem ? `<p class="note problem">The app's half couldn't be set up (${esc(round.pushProblem)}), so this round tries Calendar only.</p>` : ""}
        ${next(`At <strong>${clock(round.due)}</strong>, look at your phone without unlocking it for ${names.join(" and ")}. Then open this app again.`)}`,
    };
  },

  ask: ({ def, round, ask }) => {
    const app = ask.of === "app";
    return {
      step: 4,
      title: app
        ? "Did the app's notification come?"
        : "Did the Calendar alert come?",
      body: `${ask.first ? `<p><strong>${esc(ask.first)}</strong></p>` : ""}
        <p>It is called <strong>${app ? `App notification: ${esc(def.name.toLowerCase())}` : `Calendar alert ${round.calendar}`}</strong> and was due at ${clock(round.due)}. Not on the screen? Swipe down from the top to see the list.</p>
        ${answers("answer", ask.options)}`,
    };
  },

  setting: () => ({
    step: 4,
    title: "Let's find out why",
    body: `<p>The iPhone may be set to drop this calendar's alerts.</p>
      ${list([
        "Open the <strong>Calendar</strong> app and tap the <strong>Calendars</strong> button.",
        `Tap the ⓘ beside <strong>${CALENDAR}</strong>.`,
        "Look for a switch about alerts, such as <strong>Event Alerts</strong>. If alerts are off, turn them on. Take a screenshot for me either way.",
      ])}
      ${answers("setting", ["Alerts were off, I turned them on", "Alerts were already on", "There is no such switch"])}`,
  }),

  offer: () => ({
    step: 4,
    title: "One more, if you have 4 minutes",
    body: `<p>The two that matter are done. This one checks whether Do Not Disturb hides the reminders.</p>
      ${button("extra", "Try Do Not Disturb", "yes")}
      ${link("extra", "Skip to the end", "no")}`,
  }),

  results: () => ({
    step: 5,
    title: "Send me the results",
    body: `<p>That's everything I need.</p>
      ${button("copy", "Copy results")}
      ${problem ? `<textarea readonly aria-label="Results">${esc(resultsText())}</textarea>` : next("This page says Copied. Then paste into our chat.")}`,
  }),

  copied: () => {
    const last = state.feed?.from + setup.lastMinutes * MINUTE;
    const still = calendarOn() && last > Date.now();
    return {
      step: 5,
      title: "Copied. Now paste it in our chat",
      body: `${still ? `<p>One last alert comes at <strong>${clock(last)}</strong>. Its title ends in a time. If you can, send me that time too: it shows how quickly a changed plan reaches the phone.</p>` : ""}
        ${calendarOn() ? `<h2>When you're done with it, remove the test calendar</h2>${list(removeOnIphone(CALENDAR))}` : ""}
        ${link("copy", "Copy again")}
        ${link("start-over", "Start the whole test over")}`,
    };
  },
};

function render() {
  const now = screenNow();
  const { step, title, body } = SCREENS[now.name](now);
  const key = keyOf(now);
  const moved = key !== shown;
  shown = key;
  const progress = step
    ? `<p class="label">Step ${step} of ${STEPS}</p>
       <div class="bar" aria-hidden="true"><span style="width:${(step / STEPS) * 100}%"></span></div>`
    : '<p class="label">Trip planner reminder test</p>';
  root.innerHTML = `<div class="screen">
    ${progress}
    <h1 tabindex="-1">${title}</h1>
    ${problem ? `<p class="note problem" role="alert">${esc(problem)}</p>` : ""}
    ${body}
    ${step && past.length ? `<footer>${link("back", "Go back one step")}</footer>` : ""}
  </div>`;
  if (moved) {
    window.scrollTo(0, 0);
    root.querySelector("h1").focus({ preventScroll: true });
  }
}

// --- taps ------------------------------------------------------------------

const ACTIONS = {
  cleared: () => move({ cleared: true }),
  "turn-on": () => turnOn(),
  "skip-notify": () => move({ hello: { accepted: false } }),
  "saw-first": (seen) => move({ hello: { ...state.hello, seen } }),
  subscribe: () => subscribe(),
  added: (value) =>
    move({ feed: { ...state.feed, added: value === "No" ? "no" : value } }),
  "by-hand": () => move({ feed: { ...state.feed, byHand: true } }),
  "copy-address": async () => {
    const address = `https://${feedPath(state.feed.from)}`;
    if (await copyText(address)) {
      state.feed.addressCopied = true;
      problem = null;
      save();
    } else problem = `Your phone wouldn't copy. The address is ${address}`;
    render();
  },
  start: () => startRound(screenNow().def),
  answer: (value) => {
    const { def, round, ask } = screenNow();
    const given = { ...round.answers, [ask.of]: value };
    move({
      rounds: { ...state.rounds, [def.key]: { ...round, answers: given } },
    });
  },
  setting: (setting) => move({ setting }),
  extra: (extra) => move({ extra }),
  copy: () => copyResults(),
  back: () => {
    state = past.at(-1);
    past = past.slice(0, -1);
    problem = null;
    save();
    render();
  },
  "start-over": () => {
    state = structuredClone(EMPTY);
    past = [];
    save();
    render();
  },
};

root.addEventListener("click", (event) => {
  const target = event.target.closest("[data-action]");
  if (!target || busy) return;
  ACTIONS[target.dataset.action](target.dataset.value);
});

// --- keeping time ----------------------------------------------------------

function tick() {
  for (const element of document.querySelectorAll("[data-until]"))
    element.textContent = countdown(Number(element.dataset.until) - Date.now());
  // A screen can end by itself: the countdown runs out, or a time slips past.
  if (!busy && keyOf(screenNow()) !== shown) render();
  noteArrivals();
}

async function start() {
  render();
  if ("serviceWorker" in navigator)
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  try {
    setup = { ...setup, ...(await (await fetch("/api/setup")).json()) };
    setupProblem = !setup.publicKey;
  } catch {
    setupProblem = true;
  }
  render();
  setInterval(tick, 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) tick();
  });
}

start();
