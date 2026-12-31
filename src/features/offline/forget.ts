import { forgetSpaces, WAYS_BACK } from "@/components/resume-link";
import { outboxesWaiting, sendOutboxes, staysWaiting } from "./outboxes";
import { householdsWithTicks, sendTicks, ticksAt, ticksOf } from "./tick-store";
import { waitingIn } from "./ticks";

/** Signing out doesn't wait longer than this for a line that is too slow. */
const SEND_MS = 6000;
/** Nor for a worker that never answers. */
const WORKER_MS = 3000;

const after = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** The households with ticks the app never got. */
const unsentTicks = () =>
  householdsWithTicks().filter(
    (spaceKey) => waitingIn(ticksOf(spaceKey)).length > 0,
  );

/** Whether something made on this phone still has to be sent. */
export const isAnythingWaiting = () =>
  unsentTicks().length > 0 || outboxesWaiting().length > 0;

/** The ticks and taps still waiting here go to the app first, if they can. */
export const sendWhatWaits = () =>
  Promise.race([
    Promise.all([
      ...householdsWithTicks().map(sendTicks),
      ...outboxesWaiting().map(({ spaceKey }) => sendOutboxes(spaceKey)),
    ]),
    after(SEND_MS),
  ]);

/**
 * What stays in this browser when someone signs out. Everything else goes, so
 * that whatever the app starts to keep some day is not forgotten here.
 */
const whatStays = (names: string[]) => [
  // Which tips were shown, and the reminders switched on for this phone.
  // Those have a switch of their own.
  "guide-seen",
  ...names.filter((name) => name.startsWith("reminders:")),
  ...WAYS_BACK,
  // Ticks the app never got. They name nothing, and go out once these trips
  // are opened here again. A new name for a thing does, so it doesn't stay.
  ...unsentTicks().map(ticksAt),
  ...staysWaiting(),
];

/**
 * Clears away what this phone keeps of anybody's trips: the pages, the photos,
 * what was half typed and what was open last. `spaces` are the households that
 * signing in again brings back. The way into any other one stays: without it
 * those trips might be out of reach for good. What the open page still holds
 * in memory only goes with the page, so load another one afterwards.
 */
export async function forgetTrips(spaces: string[]) {
  try {
    sessionStorage.clear();
    const names = Object.keys(localStorage);
    const staying = whatStays(names);
    for (const name of names) {
      if (!staying.includes(name)) localStorage.removeItem(name);
    }
  } catch {
    // This browser stores nothing, so there is nothing to clear.
  }
  forgetSpaces(spaces);
  await forgetPages();
}

/** The worker does it, so that it doesn't save a page behind this. */
async function forgetPages() {
  if (!("caches" in window)) return;
  const worker = (await navigator.serviceWorker?.getRegistration())?.active;
  if (worker) {
    const { port1, port2 } = new MessageChannel();
    const done = new Promise((resolve) => {
      port1.onmessage = resolve;
    });
    worker.postMessage({ type: "forget" }, [port2]);
    await Promise.race([done, after(WORKER_MS)]);
  }
  const names = await caches.keys();
  await Promise.all(
    names
      .filter((name) => /^(pages|photos)-/.test(name))
      .map((name) => caches.delete(name)),
  );
}
