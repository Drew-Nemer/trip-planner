import { LAST_SPACE } from "@/components/resume-link";
import { householdsWithTicks, sendTicks, ticksAt, ticksOf } from "./tick-store";
import { waitingIn } from "./ticks";

/** Signing out doesn't wait longer than this for a line that is too slow. */
const SEND_MS = 6000;
/** Nor for a worker that never answers. */
const WORKER_MS = 3000;

const after = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** The packing ticks still waiting here go to the app first, if they can. */
export const sendWhatWaits = () =>
  Promise.race([
    Promise.all(householdsWithTicks().map(sendTicks)),
    after(SEND_MS),
  ]);

/**
 * What stays in this browser when someone signs out. Everything else goes, so
 * that whatever the app starts to keep some day is not forgotten here.
 */
function whatStays(names: string[], spaces: string[]): string[] {
  const last = localStorage.getItem(LAST_SPACE);
  return [
    // Which tips were shown, and the reminders switched on for this phone.
    // Those have a switch of their own.
    "guide-seen",
    ...names.filter((name) => name.startsWith("reminders:")),
    // The way back into trips that the account doesn't know. Without it they
    // might be out of reach for good.
    ...(last && !spaces.includes(last) ? [LAST_SPACE] : []),
    // Ticks the app never got. They name nothing, and go out once these trips
    // are opened here again.
    ...householdsWithTicks()
      .filter((spaceKey) => waitingIn(ticksOf(spaceKey)).length > 0)
      .map(ticksAt),
  ];
}

/**
 * Clears away what this phone keeps of anybody's trips: the pages, the photos,
 * what was half typed and what was open last. `spaces` are the households that
 * signing in again brings back. What the open page still holds in memory only
 * goes with the page, so load another one afterwards.
 */
export async function forgetTrips(spaces: string[]) {
  try {
    sessionStorage.clear();
    const names = Object.keys(localStorage);
    const staying = whatStays(names, spaces);
    for (const name of names) {
      if (!staying.includes(name)) localStorage.removeItem(name);
    }
  } catch {
    // This browser stores nothing, so there is nothing to clear.
  }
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
