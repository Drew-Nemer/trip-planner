// The reminder test: turn reminders on, lock the phone, tap the one that
// comes. It is also a sketch of how the trip planner would do it: one button,
// a test within seconds, and a line that always says "On" or "Off, because…".

const STORE = "reminder-test-v3";
const NOTES = "arrivals";
/** Time to lock the phone before the test arrives. */
const WAIT_SECONDS = 20;
/** What the test says, word for word as the server sends it. */
const EXAMPLE = {
  title: "Leave by 6:15 PM for dinner at Harrison's",
  body: "This one is only a test. Tap it to finish.",
};
/** After the due time, how long to wait for a tap before asking. */
const SETTLE = 8000;

const root = document.getElementById("app");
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

/**
 * `on` is whether the person turned reminders on. `test` is the last test
 * sent: when it was due, when it arrived, whether the page was in view then,
 * whether it was tapped, and what only the person can say: whether it showed
 * up (`saw`, asked if it wasn't tapped) and whether its words did (`words`).
 */
let state = { on: false, test: null };
let publicKey = null;
/** Whether the phone still holds its side of the connection. */
let connected = true;
let busy = false;
/** Why the last tap did not work, in words. */
let problem = null;
let shown = null;

try {
  state = { ...state, ...JSON.parse(localStorage.getItem(STORE) ?? "{}") };
} catch {
  // Private browsing: start afresh.
}

function update(changes) {
  state = { ...state, ...changes };
  try {
    localStorage.setItem(STORE, JSON.stringify(state));
  } catch {
    // Private browsing: it lasts until the page closes.
  }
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

/** A key written in web-safe base64, as the bytes the browser wants. */
function keyBytes(text) {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

// --- the connection between this phone and the server ----------------------

const fetchPublicKey = () =>
  fetch("/api/setup")
    .then((response) => response.json())
    .then((setup) => setup.publicKey)
    .catch(() => null);

async function currentSubscription() {
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

async function subscribe() {
  publicKey ??= await fetchPublicKey();
  if (!publicKey) throw new Error("the server didn't answer");
  const registration = await navigator.serviceWorker.ready;
  const key = keyBytes(publicKey);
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

/** Asks the server for one test, to arrive after the wait. */
async function sendTest() {
  const id = `test-${Date.now().toString(36)}`;
  const response = await fetch("/api/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      subscription: await subscribe(),
      id,
      waitSeconds: WAIT_SECONDS,
    }),
  });
  if (!response.ok) {
    const answer = await response.json().catch(() => ({}));
    throw new Error(answer.error ?? `the server said ${response.status}`);
  }
  const due = Date.now() + WAIT_SECONDS * 1000;
  return {
    id,
    due,
    arrivedAt: null,
    inView: false,
    tapped: false,
    saw: null,
    words: null,
  };
}

/** Turns reminders on if they aren't, and sends a test either way. */
async function turnOn() {
  // Ask before anything else: Safari only shows the question right after a tap.
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return render();
  busy = true;
  problem = null;
  render();
  try {
    const test = await sendTest();
    connected = true;
    busy = false;
    update({ on: true, test });
  } catch (error) {
    busy = false;
    problem = `That didn't work: ${error.message}. Check your signal and try again.`;
    render();
  }
}

async function turnOff() {
  await (await currentSubscription())?.unsubscribe();
  update({ on: false, test: null });
}

// --- did it arrive, and was it seen? --------------------------------------

async function readNote(kind, id) {
  if (!("caches" in window)) return null;
  const cache = await caches.open(NOTES);
  const kept = await cache.match(`/${kind}/${id}`);
  return kept ? kept.json() : null;
}

async function checkNotes() {
  const { test } = state;
  if (!test || (test.arrivedAt && test.tapped)) return;
  const arrived = await readNote("arrived", test.id).catch(() => null);
  const tapped = await readNote("tapped", test.id).catch(() => null);
  if (state.test?.id !== test.id) return;
  if ((arrived && !test.arrivedAt) || (tapped && !test.tapped))
    update({
      test: {
        ...state.test,
        arrivedAt: arrived?.at ?? null,
        inView: arrived?.inView ?? false,
        tapped: test.tapped || Boolean(tapped),
      },
    });
}

/** Tells the server's log how the test went, once a screen, nothing personal. */
function report(screen) {
  const { test } = state;
  if (!test || test.reported === screen) return;
  test.reported = screen;
  fetch("/api/result", { method: "POST", body: details(), keepalive: true });
}

function details() {
  const { on, test } = state;
  const lines = [
    `Reminder test, ${new Date().toLocaleString()}`,
    `Phone: ${navigator.userAgent}`,
    `Turned on: ${on}. Allowed: ${canNotify ? Notification.permission : "not available"}. Connected: ${connected}.`,
  ];
  if (test)
    lines.push(
      `Test due ${clock(test.due)}: ${test.arrivedAt ? `arrived ${((test.arrivedAt - test.due) / 1000).toFixed(1)} s after that, app ${test.inView ? "open" : "closed or phone locked"}` : "arrival not noted"}, tapped: ${test.tapped}, seen: ${test.saw ?? "not asked"}, words: ${test.words ?? "not answered"}.`,
    );
  return lines.join("\n");
}

// --- the screens -----------------------------------------------------------

function screenNow() {
  if (!isApplePhone) return "computer";
  if (!onHomeScreen) return "install";
  if (!canNotify) return "old-phone";
  if (Notification.permission === "denied") return "blocked";
  const { on, test } = state;
  if (!on || !connected) return "off";
  if (!test) return "off";
  if (test.arrivedAt && test.inView) return "open";
  if (test.tapped || test.saw === "yes") {
    // Tests from before the wording changed never asked about the words.
    if (test.words === undefined) return "again";
    if (test.words === null) return "words";
    return test.words === "no" ? "covered" : "works";
  }
  if (Date.now() < test.due + SETTLE) return "wait";
  if (test.saw === null) return "ask";
  return test.arrivedAt ? "hidden" : "missing";
}

const SHARE_ICON =
  '<svg class="share-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m0 0L8 7m4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';

const button = (action, label) =>
  `<button type="button" data-action="${action}"${busy ? " disabled" : ""}>${busy ? "One moment…" : label}</button>`;
const plain = (action, label) =>
  `<button type="button" class="plain" data-action="${action}">${label}</button>`;
const link = (action, label) =>
  `<button type="button" class="link" data-action="${action}">${label}</button>`;
const list = (items) =>
  `<ol class="do">${items.map((item) => `<li>${item}</li>`).join("")}</ol>`;
const next = (html) =>
  `<div class="next"><h2>What you'll see next</h2><p>${html}</p></div>`;

/** A notification as it looks on a locked iPhone, near enough to recognize. */
const picture = (title, text) =>
  `<span class="picture"><img src="/icon-180.png" width="38" height="38" alt="" /><span><strong>${esc(title)}</strong><span>${esc(text)}</span></span></span>`;
const choice = (action, title, text) =>
  `<button type="button" class="choice" data-action="${action}">${picture(title, text)}</button>`;

const OLD_CALENDARS = `<details>
    <summary>Added a test calendar earlier?</summary>
    <p>Those tests are over and their alerts are switched off. To remove one on the iPhone: open Calendar, tap Calendars, tap the ⓘ beside <strong>Reminder test calendar</strong> or <strong>Trip reminder test</strong>, then Unsubscribe. On a Mac: hold Control, click its name in the list, and choose Unsubscribe.</p>
  </details>`;

/** Each screen: the status line, a title, and what it holds. */
const SCREENS = {
  computer: () => ({
    title: "Open this on your iPhone",
    body: `<p>You have it open on ${isMac ? "a Mac" : "a device that isn't an iPhone"}. The test only works on the iPhone.</p>
      <img class="scan" src="/open-on-iphone.svg" width="220" height="220" alt="Code that opens trip-reminder-test.vercel.app" />
      ${next("Point the iPhone's camera at the code and tap the yellow link.")}
      ${OLD_CALENDARS}`,
  }),

  install: () => ({
    title: "Put this page on your Home Screen",
    body: `${list([
      `Tap Share ${SHARE_ICON}. If you don't see it, tap the ••• button first.`,
      "Tap <strong>Add to Home Screen</strong>, leave <strong>Open as Web App</strong> on, and tap <strong>Add</strong>.",
      "Open <strong>Reminder test</strong> from your Home Screen.",
    ])}
    ${next("The same page as an app, with one button. If it's already on your Home Screen, open it from there.")}`,
  }),

  "old-phone": () => ({
    status: "Off, because this iPhone doesn't offer them",
    title: "This iPhone needs an update",
    body: "<p>Reminders from an app like this need iOS 16.4 or later. Open Settings, then General, then Software Update.</p>",
  }),

  off: () => ({
    status:
      state.on && !connected
        ? "Off, because the iPhone dropped the connection"
        : "Off",
    title: "Trip reminders",
    body: `<p>One button, then one test with your phone locked. It takes about a minute.</p>
      ${button("turn-on", problem ? "Try again" : "Turn on reminders")}
      ${next("Your iPhone may ask for permission: tap <strong>Allow</strong>. Then lock your phone, and a test arrives about 20 seconds later.")}
      ${OLD_CALENDARS}`,
  }),

  blocked: () => ({
    status: "Off, because this iPhone is blocking them",
    title: "Allow notifications first",
    body: `${list([
      "Open the <strong>Settings</strong> app and tap <strong>Notifications</strong>.",
      "Tap <strong>Reminder test</strong> in the list.",
      "Turn on <strong>Allow Notifications</strong>, then come back here.",
    ])}
    ${next("This page notices by itself and shows the Turn on button.")}`,
  }),

  wait: ({ test }) => ({
    status: "On, test on its way",
    title: "Lock your phone now",
    body: `<p class="countdown" data-until="${test.due}">${countdown(test.due - Date.now())}</p>
      <div class="next"><h2>What you'll see next</h2>
        <p>Your locked screen lights up with this. Read it, then tap it.</p>
        ${picture(EXAMPLE.title, EXAMPLE.body)}
      </div>`,
  }),

  again: () => ({
    status: "On",
    title: "One more, worded like a real reminder",
    body: `<p>The last one arrived, but its words didn't say much. This one reads like the real thing.</p>
      ${button("turn-on", "Send the test")}
      ${next("A countdown starts. Lock your phone, and the test arrives about 20 seconds later.")}`,
  }),

  words: () => ({
    status: "On, one question left",
    title: "What did your locked screen say?",
    body: `<div class="answers">
        ${choice("words-shown", EXAMPLE.title, EXAMPLE.body)}
        ${choice("words-hidden", "Reminder test", "Notification")}
      </div>
      <p>If the words only appeared when you looked at the phone, pick the first one.</p>`,
  }),

  covered: () => ({
    status: "On, but your iPhone hides the words",
    title: "Let the words show",
    body: `${list([
      "Open <strong>Settings</strong>, then <strong>Notifications</strong>, then <strong>Reminder test</strong>.",
      "Tap <strong>Show Previews</strong> and choose <strong>Always</strong>.",
      "Come back here and send another test.",
    ])}
    <p>This changes only this app. Anyone who can see your phone can then read its reminders.</p>
    ${button("turn-on", "Send another test")}
    ${link("words-fine", "Leave them hidden, that's fine for me")}`,
  }),

  ask: () => ({
    status: "On, one question left",
    title: "Did the test show up on your locked phone?",
    body: `<div class="answers">${plain("saw", "Yes, it showed up")}${plain("missed", "No, I didn't see it")}</div>`,
  }),

  works: ({ test }) => ({
    status: "On and working",
    good: true,
    title: "Reminders work on this phone",
    body: `<p>${test.arrivedAt ? `The test arrived at ${clock(test.arrivedAt)}, with your phone locked or this app closed.` : "You saw the test with your phone locked."}</p>
      <p><strong>That's all I need. Tell me "it worked" in our chat.</strong></p>
      ${link("turn-on", "Send another test")}
      ${link("turn-off", "Turn reminders off")}
      ${OLD_CALENDARS}`,
  }),

  open: () => ({
    status: "On, not tested locked yet",
    title: "Once more, with your phone locked",
    body: `<p>That one arrived while this page was open. The one that counts is on a locked phone.</p>
      ${button("turn-on", "Send another test")}
      ${next("The countdown starts again. Lock your phone straight away.")}
      ${link("was-locked", "My phone was locked, and it showed up")}`,
  }),

  hidden: () => ({
    status: "On, but a setting is hiding them",
    title: "It reached your phone, but didn't show",
    body: `${list([
      "Swipe down from the top right corner. If <strong>Focus</strong> or Do Not Disturb is on, turn it off.",
      "Open <strong>Settings</strong>, <strong>Notifications</strong>, <strong>Reminder test</strong>. Tick Lock Screen, Notification Center and Banners, turn on Sounds, and choose Immediate Delivery if you see it.",
      "Wearing an Apple Watch? It may have shown there instead.",
    ])}
    ${button("turn-on", "Send another test")}
    ${link("copy", "Still nothing? Copy the details to send me")}`,
  }),

  missing: () => ({
    status: "On, but the test didn't arrive",
    title: "The test didn't reach your phone",
    body: `${list([
      "Check that airplane mode is off and a web page opens in Safari.",
      "Swipe down from the top right corner. If <strong>Focus</strong> or Do Not Disturb is on, turn it off.",
      "Open <strong>Settings</strong>, <strong>Notifications</strong>, <strong>Reminder test</strong>, and check that Allow Notifications and Lock Screen are on.",
    ])}
    ${button("turn-on", "Send another test")}
    ${link("copy", "Still nothing? Copy the details to send me")}`,
  }),
};

function render() {
  const name = screenNow();
  const { status, good, title, body } = SCREENS[name](state);
  const moved = name !== shown;
  shown = name;
  root.innerHTML = `<div class="screen">
    ${status ? `<p class="status${good ? " good" : ""}">${status}</p>` : '<p class="label">Trip planner reminder test</p>'}
    <h1 tabindex="-1">${title}</h1>
    ${problem ? `<p class="note problem" role="alert">${esc(problem)}</p>` : ""}
    ${body}
  </div>`;
  if (moved) {
    window.scrollTo(0, 0);
    root.querySelector("h1").focus({ preventScroll: true });
  }
  if (["words", "works", "covered", "hidden", "missing"].includes(name))
    report(name);
}

// --- taps ------------------------------------------------------------------

const answer = (saw) => update({ test: { ...state.test, saw } });
const ACTIONS = {
  "turn-on": turnOn,
  "turn-off": turnOff,
  saw: () => answer("yes"),
  missed: () => answer("no"),
  "words-shown": () => update({ test: { ...state.test, words: "yes" } }),
  "words-hidden": () => update({ test: { ...state.test, words: "no" } }),
  "words-fine": () =>
    update({ test: { ...state.test, words: "hidden, fine" } }),
  "was-locked": () =>
    update({ test: { ...state.test, inView: false, saw: "yes" } }),
  copy: async () => {
    const text = details();
    try {
      await navigator.clipboard.writeText(text);
      problem = "Copied. Paste it in our chat.";
    } catch {
      problem = `Your phone wouldn't copy. Send me this instead: ${text}`;
    }
    render();
  },
};

root.addEventListener("click", (event) => {
  const target = event.target.closest("[data-action]");
  if (!target || busy) return;
  ACTIONS[target.dataset.action]();
});

// --- keeping up ------------------------------------------------------------

function tick() {
  for (const element of document.querySelectorAll("[data-until]"))
    element.textContent = countdown(Number(element.dataset.until) - Date.now());
  // A screen can end by itself: time runs out, or a setting is changed.
  if (!busy && screenNow() !== shown) render();
  checkNotes();
}

/** A tap that opened the page from closed names the test in the address. */
function noteTapInAddress() {
  const id = new URLSearchParams(location.search).get("tapped");
  if (!id) return;
  history.replaceState(null, "", location.pathname);
  if (state.test?.id === id) update({ test: { ...state.test, tapped: true } });
}

/** iPhones don't say when they drop a connection, so look on every visit. */
async function checkConnection() {
  if (!state.on || !canNotify) return;
  connected = Boolean(await currentSubscription());
}

async function start() {
  render();
  noteTapInAddress();
  if (!canNotify) return;
  navigator.serviceWorker.register("/sw.js").catch(() => {});
  setInterval(tick, 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkConnection().then(tick);
  });
  publicKey = await fetchPublicKey();
  await checkConnection();
  tick();
}

start();
