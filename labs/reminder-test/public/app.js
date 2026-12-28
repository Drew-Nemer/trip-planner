// The reminder test's one page. Each round sends the same reminder two ways
// at once, a notification from this app and an alert in the phone's own
// Calendar, and asks what showed up. Answers stay on the phone until copied.

const STORE = "reminder-test-v1";
const ARRIVALS = "arrivals";
/** How far ahead a round's reminders are due: time to add the alert and lock. */
const ROUND_SECONDS = 180;
const HOME = "/test/";

const ON_TIME = ["On time", "Late", "Never"];

/** The rounds, in the order worth doing them. */
const ROUNDS = [
  {
    key: "locked",
    name: "Phone locked",
    needed: true,
    intro: "The everyday case: phone locked and put down.",
    step: "Lock your phone and put it down until the time above.",
    appAnswers: ON_TIME,
    calendarAnswers: ON_TIME,
  },
  {
    key: "airplane",
    name: "Airplane mode",
    needed: true,
    intro: "Stands in for no signal on the mountain.",
    step: "Turn on airplane mode, check Wi-Fi is off too, and lock your phone.",
    after:
      "A minute after the time above, turn airplane mode off and watch for the app notification.",
    appAnswers: ["On time", "Only once back online", "Never"],
    calendarAnswers: ON_TIME,
  },
  {
    key: "dnd",
    name: "Do Not Disturb",
    needed: false,
    intro: "Turn on Do Not Disturb before you start this one.",
    step: "Lock your phone.",
    after: "Turn Do Not Disturb off when you have looked.",
    appAnswers: ["Lit up the screen", "Only in the list", "Never"],
    calendarAnswers: ["Lit up the screen", "Only in the list", "Never"],
  },
  {
    key: "silent",
    name: "Silent mode",
    needed: false,
    intro: "Switch your phone to silent before you start this one.",
    step: "Lock your phone.",
    appAnswers: ["Made a sound", "Showed silently", "Never"],
    calendarAnswers: ["Made a sound", "Showed silently", "Never"],
  },
];

const root = document.getElementById("app");
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const isApplePhone =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const onHomeScreen =
  navigator.standalone === true ||
  matchMedia("(display-mode: standalone)").matches;
const canNotify =
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

const state = load();
/** What the server says about itself; filled in when the page opens. */
let setup = { publicKey: null, feedMinutes: [5, 30, 90] };
/** The button whose work is under way, so it can say so. */
let busy = null;
/** Why notifications could not be turned on, in words for the tester. */
let turnOnProblem = null;
let copied = null;
let lastPhases = "";

function load() {
  const empty = { hello: null, rounds: {}, feed: null, notes: "" };
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(STORE) ?? "{}") };
  } catch {
    return empty;
  }
}

function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify(state));
  } catch {
    // Private browsing: the answers last until the page closes.
  }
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

function clock(time, seconds = true) {
  return new Date(time).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
    ...(seconds && { second: "2-digit" }),
  });
}

function countdown(ms) {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** A length of time in words: "2 s", "3 min 5 s". */
function span(ms) {
  const seconds = Math.round(Math.abs(ms) / 1000);
  if (seconds < 60) return `${seconds} s`;
  return `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}

const newId = (prefix) => `${prefix}-${Date.now().toString(36)}`;

function post(path, body) {
  return fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** A key written in web-safe base64, as the bytes the browser wants. */
function keyBytes(text) {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

function notificationsOn() {
  return (
    canNotify &&
    Notification.permission === "granted" &&
    state.hello?.accepted === true
  );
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

/** Asks for permission, subscribes, and sends a first notification at once. */
async function turnOn() {
  turnOnProblem = null;
  // Ask before anything else: Safari only shows the question right after a tap.
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    turnOnProblem =
      "Notifications are blocked for this app. Open Settings, Notifications, Reminder test, allow them, then come back and tap again.";
    return render();
  }
  busy = "hello";
  render();
  const hello = { id: newId("hello"), sentAt: Date.now(), arrivedAt: null };
  try {
    const response = await post("/api/push", {
      subscription: await subscription(),
      round: "hello",
      id: hello.id,
      waitSeconds: 0,
      timeZone,
    });
    const answer = await response.json().catch(() => ({}));
    hello.accepted = answer.accepted === true;
    hello.status = answer.status ?? response.status;
    hello.reason = answer.reason ?? answer.error ?? null;
  } catch (error) {
    hello.accepted = false;
    hello.status = null;
    hello.reason = error.message;
  }
  state.hello = hello;
  busy = null;
  save();
  render();
}

// --- rounds ----------------------------------------------------------------

async function startRound(key) {
  const round = {
    id: newId(key),
    due: Date.now() + ROUND_SECONDS * 1000,
    push: false,
    pushProblem: null,
    arrivedAt: null,
    app: null,
    calendar: null,
  };
  if (notificationsOn()) {
    busy = key;
    render();
    try {
      const response = await post("/api/push", {
        subscription: await subscription(),
        round: key,
        id: round.id,
        waitSeconds: ROUND_SECONDS,
        timeZone,
      });
      const answer = await response.json().catch(() => ({}));
      if (response.ok) {
        // The server's clock decides, so both reminders share one moment.
        round.due = Date.parse(answer.due);
        round.push = true;
      } else {
        round.pushProblem =
          answer.error ?? `The server answered ${response.status}.`;
      }
    } catch {
      round.pushProblem = "Couldn't reach the server.";
    }
    busy = null;
  }
  state.rounds[key] = round;
  save();
  render();
}

function alertAddress(key, round, inPlace) {
  const query = new URLSearchParams({
    at: round.due,
    round: key,
    tz: timeZone,
  });
  // The first address is outside this app's own pages, so iPhone opens it in
  // a Safari sheet that knows calendar files. The second stays inside.
  return `${inPlace ? HOME : "/"}alert.ics?${query}`;
}

function phaseOf(round) {
  if (!round) return "idle";
  return Date.now() < round.due ? "waiting" : "asking";
}

function roundDone(round) {
  return Boolean(round?.calendar && (round.app || !round.push));
}

// --- the subscribed calendar ----------------------------------------------

function feedAddress() {
  const query = new URLSearchParams({ from: state.feed.from, tz: timeZone });
  return `webcal://${location.host}/calendar.ics?${query}`;
}

function subscribeFeed() {
  state.feed = {
    from: Date.now(),
    answers: setup.feedMinutes.map(() => ({ came: null, copy: "" })),
  };
  save();
  render();
  location.href = feedAddress();
}

// --- when did each notification reach this phone? -------------------------

async function arrivedAt(id) {
  if (!("caches" in window)) return null;
  const cache = await caches.open(ARRIVALS);
  const kept = await cache.match(`/arrived/${id}`);
  return kept ? Number(await kept.text()) : null;
}

async function noteArrivals() {
  // Stop looking after half an hour: by then it is not coming.
  const recently = Date.now() - 30 * 60_000;
  const waiting = [state.hello, ...Object.values(state.rounds)].filter(
    (sent) =>
      sent &&
      sent.arrivedAt === null &&
      (sent.push ?? true) &&
      (sent.due ?? sent.sentAt) > recently,
  );
  let found = false;
  for (const sent of waiting) {
    const time = await arrivedAt(sent.id).catch(() => null);
    if (time) {
      sent.arrivedAt = time;
      found = true;
    }
  }
  if (found) {
    save();
    render();
  }
}

// --- results ---------------------------------------------------------------

function resultsText() {
  const lines = [
    `Reminder test results, ${new Date().toLocaleString()} (${timeZone})`,
    `Phone: ${navigator.userAgent}`,
    `Opened from Home Screen: ${onHomeScreen ? "yes" : "no"}. Notifications: ${
      canNotify ? Notification.permission : "not available here"
    }. Shows them without a script: ${"pushManager" in window ? "yes" : "no"}.`,
  ];
  const { hello } = state;
  if (!hello) lines.push("First notification: not tried.");
  else if (!hello.accepted)
    lines.push(
      `First notification: refused (${hello.status ?? "no answer"}) ${hello.reason ?? ""}`,
    );
  else
    lines.push(
      `First notification: accepted (${hello.status}), ${
        hello.arrivedAt
          ? `logged ${span(hello.arrivedAt - hello.sentAt)} after sending`
          : "arrival not logged"
      }.`,
    );
  for (const { key, name } of ROUNDS) {
    const round = state.rounds[key];
    if (!round) {
      lines.push(`${name}: not run.`);
      continue;
    }
    const app = !round.push
      ? `not sent${round.pushProblem ? ` (${round.pushProblem})` : ""}`
      : `${round.app ?? "no answer"}${
          round.arrivedAt
            ? `, logged ${span(round.arrivedAt - round.due)} ${
                round.arrivedAt < round.due ? "before" : "after"
              } due`
            : ", arrival not logged"
        }`;
    lines.push(
      `${name} (due ${clock(round.due)}): app notification = ${app}; calendar alert = ${
        round.calendar ?? "no answer"
      }${round.inPlace ? " (added the second way)" : ""}.`,
    );
  }
  if (!state.feed) lines.push("Test calendar: not subscribed.");
  else {
    lines.push(`Test calendar: subscribed ${clock(state.feed.from, false)}.`);
    state.feed.answers.forEach((answer, index) => {
      const due = state.feed.from + setup.feedMinutes[index] * 60_000;
      lines.push(
        `  Alert ${index + 1} (due ${clock(due, false)}): ${
          answer.came ?? "no answer"
        }${answer.copy ? `, said "copy from ${answer.copy}"` : ""}.`,
      );
    });
  }
  if (state.notes.trim()) lines.push(`Notes: ${state.notes.trim()}`);
  return lines.join("\n");
}

async function copyResults() {
  const text = resultsText();
  // A copy in the server's log too, in case the paste goes astray.
  fetch("/api/result", { method: "POST", body: text, keepalive: true }).catch(
    () => {},
  );
  try {
    await navigator.clipboard.writeText(text);
    copied = "yes";
  } catch {
    copied = "no";
  }
  render();
  if (copied === "no") document.getElementById("results")?.select();
}

// --- what is on screen -----------------------------------------------------

const SHARE_ICON =
  '<svg class="share-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m0 0L8 7m4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';

function choices(action, extra, options, picked) {
  return `<div class="choices">${options
    .map(
      (option) =>
        `<button type="button" data-action="${action}" ${extra} data-value="${esc(option)}" aria-pressed="${option === picked}">${esc(option)}</button>`,
    )
    .join("")}</div>`;
}

function installStep() {
  return `<section class="step">
    <header>
      <p class="label">First</p>
      <h2>Put this page on your Home Screen</h2>
    </header>
    <ol class="do">
      <li>In Safari, tap Share ${SHARE_ICON}. If you don't see it, tap the ••• button first.</li>
      <li>Tap <strong>Add to Home Screen</strong>. Leave <strong>Open as Web App</strong> on, then tap <strong>Add</strong>.</li>
      <li>Open <strong>Reminder test</strong> from your Home Screen and carry on there.</li>
    </ol>
    <p class="small quiet">An iPhone only lets a web page send notifications once it is on the Home Screen, which is where the trip planner will live too.</p>
  </section>`;
}

function helloNote() {
  const { hello } = state;
  if (busy === "hello") return '<p class="note">Sending the first one…</p>';
  if (turnOnProblem) return `<p class="note problem">${esc(turnOnProblem)}</p>`;
  if (!hello) return "";
  if (!hello.accepted)
    return `<p class="note problem">The first notification was refused (${esc(
      hello.status ?? "no answer",
    )}). ${esc(hello.reason ?? "")} Send me a screenshot of this.</p>`;
  const arrived = hello.arrivedAt
    ? `This phone logged it ${span(hello.arrivedAt - hello.sentAt)} after it was sent.`
    : "You should see it within a few seconds. If no banner shows, swipe down from the top of the screen to look in the list.";
  return `<p class="note">Notifications are on, and the first one was accepted. ${arrived}</p>`;
}

function notifyStep() {
  let body;
  if (!canNotify)
    body =
      '<p class="note problem">This browser can\'t take notifications from a web page, so the rounds below will try the calendar alert only.</p>';
  else if (!setup.publicKey)
    body =
      '<p class="note problem">The server isn\'t ready to send notifications yet. The calendar half of each round still works.</p>';
  else
    body = `<button type="button" data-action="turn-on" ${busy === "hello" ? "disabled" : ""}>${
      notificationsOn() ? "Send another first one" : "Turn on notifications"
    }</button>${helloNote()}`;
  return `<section class="step">
    <header>
      <p class="label">Step 1</p>
      <h2>Turn on notifications</h2>
      <p class="small quiet">Tap, then choose Allow. One notification is sent straight away to check the line works.</p>
    </header>
    ${body}
  </section>`;
}

function roundBody(def, round) {
  const phase = phaseOf(round);
  if (phase === "idle") {
    const calendarOnly = notificationsOn()
      ? ""
      : '<p class="small quiet">Notifications aren\'t on, so this round tries the calendar alert only.</p>';
    return `<p class="small quiet">${esc(def.intro)}</p>
      ${calendarOnly}
      <button type="button" data-action="start" data-round="${def.key}" ${busy === def.key ? "disabled" : ""}>${
        busy === def.key ? "Starting…" : "Start this round"
      }</button>`;
  }
  const problem = round.pushProblem
    ? `<p class="note problem">The app notification couldn't be set up: ${esc(round.pushProblem)} The calendar alert still works.</p>`
    : "";
  if (phase === "waiting") {
    const both = round.push ? "Both are due" : "The calendar alert is due";
    return `<p>${both} at <span class="due">${clock(round.due)}</span>, in <span class="due" data-until="${round.due}">${countdown(round.due - Date.now())}</span>.</p>
      ${problem}
      <ol class="do">
        <li>
          <a class="button" href="${esc(alertAddress(def.key, round, false))}" target="_blank" rel="noopener" data-action="added" data-round="${def.key}">Add the calendar alert</a>
          <p class="small quiet">A calendar sheet opens. Tap Add to Calendar, then Done to come back here.</p>
          <a class="small quiet" href="${esc(alertAddress(def.key, round, true))}" data-action="added-in-place" data-round="${def.key}">Nothing opened? Try it this way.</a>
        </li>
        <li>${esc(def.step)}</li>
        ${def.after ? `<li>${esc(def.after)}</li>` : ""}
      </ol>
      <button type="button" class="link" data-action="reset" data-round="${def.key}">Cancel this round</button>`;
  }
  const logged = !round.push
    ? ""
    : round.arrivedAt
      ? `<p class="small quiet">This phone logged it at ${clock(round.arrivedAt)}, ${span(
          round.arrivedAt - round.due,
        )} ${round.arrivedAt < round.due ? "before" : "after"} it was due.</p>`
      : '<p class="small quiet">This phone hasn\'t logged it arriving yet.</p>';
  const appAsk = round.push
    ? `<div class="ask">
        <h3>App notification</h3>
        ${choices("answer-app", `data-round="${def.key}"`, def.appAnswers, round.app)}
        ${logged}
      </div>`
    : "";
  return `<p>${round.push ? "Both were" : "The calendar alert was"} due at <span class="due">${clock(round.due)}</span>. What showed up?</p>
    ${problem}
    ${def.after ? `<p class="small quiet">${esc(def.after)}</p>` : ""}
    ${appAsk}
    <div class="ask">
      <h3>Calendar alert</h3>
      ${choices("answer-calendar", `data-round="${def.key}"`, def.calendarAnswers, round.calendar)}
    </div>
    <button type="button" class="link" data-action="reset" data-round="${def.key}">Run this round again</button>`;
}

function roundCard(def, index) {
  const round = state.rounds[def.key];
  const tag = roundDone(round)
    ? '<span class="tag done">Done</span>'
    : def.needed
      ? '<span class="tag">Needed</span>'
      : '<span class="tag optional">Optional</span>';
  return `<article class="round">
    <header><h3>Round ${index + 1}: ${esc(def.name)}</h3>${tag}</header>
    ${roundBody(def, round)}
  </article>`;
}

function roundsStep() {
  return `<section class="step">
    <header>
      <p class="label">Step 2</p>
      <h2>Run the rounds</h2>
      <p class="small quiet">Each round sets the same reminder two ways, due three minutes later: a notification from this app, and an alert in your iPhone's Calendar. Then you say what showed up.</p>
    </header>
    ${ROUNDS.map(roundCard).join("")}
  </section>`;
}

function feedRows() {
  return state.feed.answers
    .map((answer, index) => {
      const due = state.feed.from + setup.feedMinutes[index] * 60_000;
      return `<div class="feed-row">
        <h3>Alert ${index + 1}, due ${clock(due, false)}</h3>
        ${choices("answer-feed", `data-index="${index}"`, ["Came", "Never came"], answer.came)}
        <label class="small quiet" for="copy-${index}">Its title ended "copy from…"</label>
        <input type="text" id="copy-${index}" data-field="copy" data-index="${index}" value="${esc(answer.copy)}" placeholder="for example 4:40 PM" autocomplete="off" />
      </div>`;
    })
    .join("");
}

function feedStep() {
  const body = !state.feed
    ? `<button type="button" data-action="subscribe">Subscribe to the test calendar</button>
       <p class="small quiet">Calendar asks whether to subscribe. Say yes, then come back here.</p>`
    : `<p class="note">Subscribed at ${clock(state.feed.from, false)}. Three alerts are due over the next hour and a half. You can close this app and get on with your day.</p>
       <p class="small quiet">Each alert's title ends with "copy from" and a time. That is when your phone last fetched the calendar, which shows how quickly a changed plan would reach her.</p>
       ${feedRows()}
       <p class="small quiet">If none come: in the Calendar app tap Calendars, then the ⓘ beside "Reminder test calendar", and send me a screenshot of that screen. When you are done, the same screen lets you remove the calendar.</p>
       <a class="small quiet" href="${esc(feedAddress())}">Open the subscribe question again</a>
       <button type="button" class="link" data-action="reset-feed">Start the calendar part over</button>`;
  return `<section class="step">
    <header>
      <p class="label">Step 3</p>
      <h2>Subscribe to a test calendar</h2>
      <p class="small quiet">This is how alerts would really reach her: she subscribes to the trip's calendar once, and the app keeps it up to date.</p>
    </header>
    ${body}
  </section>`;
}

function resultsStep() {
  const said =
    copied === "yes"
      ? '<p class="note">Copied. Paste it into our thread.</p>'
      : copied === "no"
        ? '<p class="note problem">Couldn\'t copy by itself. The text below is selected: copy it and paste it into our thread.</p>'
        : "";
  return `<section class="step">
    <header>
      <p class="label">Last</p>
      <h2>Send me the results</h2>
    </header>
    <label class="small quiet" for="notes">Anything odd along the way? (optional)</label>
    <input type="text" id="notes" data-field="notes" value="${esc(state.notes)}" autocomplete="off" />
    <button type="button" data-action="copy">Copy results</button>
    ${said}
    <textarea id="results" readonly aria-label="Results">${esc(resultsText())}</textarea>
  </section>`;
}

function render() {
  lastPhases = phases();
  const intro = `<header class="top">
    <p class="label">Trip planner</p>
    <h1>Reminder test</h1>
    <p class="quiet">Two ways the app could remind her, tried side by side on your iPhone. About ten minutes, plus one calendar you leave running.</p>
    ${
      isApplePhone
        ? ""
        : '<p class="small quiet">This test is meant for an iPhone. It runs here too, for a look, but the answers that matter come from the phone.</p>'
    }
  </header>`;
  // On an iPhone the page must be opened from the Home Screen before the
  // rest means anything.
  root.innerHTML =
    isApplePhone && !onHomeScreen
      ? intro + installStep()
      : intro + notifyStep() + roundsStep() + feedStep() + resultsStep();
}

// --- taps and typing -------------------------------------------------------

const ACTIONS = {
  "turn-on": () => turnOn(),
  start: ({ round }) => startRound(round),
  reset: ({ round }) => {
    delete state.rounds[round];
  },
  added: ({ round }) => {
    state.rounds[round].inPlace = false;
  },
  "added-in-place": ({ round }) => {
    state.rounds[round].inPlace = true;
  },
  "answer-app": ({ round, value }) => {
    state.rounds[round].app = value;
  },
  "answer-calendar": ({ round, value }) => {
    state.rounds[round].calendar = value;
  },
  "answer-feed": ({ index, value }) => {
    state.feed.answers[Number(index)].came = value;
  },
  subscribe: () => subscribeFeed(),
  "reset-feed": () => {
    state.feed = null;
  },
  copy: () => copyResults(),
};

root.addEventListener("click", (event) => {
  const target = event.target.closest("[data-action]");
  if (!target || target.disabled) return;
  const action = target.dataset.action;
  const waits = ACTIONS[action](target.dataset);
  // The two "added" links must be left alone to open their address.
  if (waits instanceof Promise || action.startsWith("added")) return save();
  copied = null;
  save();
  render();
});

root.addEventListener("input", (event) => {
  const { field, index } = event.target.dataset;
  if (field === "notes") state.notes = event.target.value;
  if (field === "copy")
    state.feed.answers[Number(index)].copy = event.target.value;
  save();
  const results = document.getElementById("results");
  if (results) results.value = resultsText();
});

// --- keeping the clock ----------------------------------------------------

function phases() {
  return ROUNDS.map(({ key }) => phaseOf(state.rounds[key])).join();
}

function tick() {
  for (const element of document.querySelectorAll("[data-until]"))
    element.textContent = countdown(Number(element.dataset.until) - Date.now());
  // A round whose time has come switches to its questions.
  if (phases() !== lastPhases) render();
  noteArrivals();
}

async function start() {
  render();
  if ("serviceWorker" in navigator)
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  try {
    setup = { ...setup, ...(await (await fetch("/api/setup")).json()) };
  } catch {
    // Offline or the server is down: the page says notifications aren't ready.
  }
  render();
  setInterval(tick, 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) tick();
  });
}

start();
