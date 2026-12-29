import type { ReminderKind } from "@/lib/database.types";
import { USUAL_KINDS } from "./kinds";
import type { Subscription } from "./push-service";
import type { Phone, Test } from "./screens";

/** Written by `public/reminders-sw.js`, so both names must agree. */
const NOTES = "reminders-v1";
/** A background script that never gets ready must not hang the button. */
const READY_MS = 10_000;

/** What this phone remembers about its reminders, for each household. */
export type Kept = {
  on: boolean;
  /** What this phone wants to hear about. The server is told, never asked. */
  kinds: ReminderKind[];
  test: Test | null;
  /** The address the server was last given, and when. */
  endpoint: string | null;
  told: number;
  /** The zone it was in then. */
  zone: string | null;
  /** The "reminders stopped" notice was put away. */
  quiet: boolean;
};
const NOTHING: Kept = {
  on: false,
  kinds: USUAL_KINDS,
  test: null,
  endpoint: null,
  told: 0,
  zone: null,
  quiet: false,
};

const placeFor = (spaceKey: string) => `reminders:${spaceKey}`;

export function readKept(spaceKey: string): Kept {
  try {
    const kept = JSON.parse(localStorage.getItem(placeFor(spaceKey)) ?? "{}");
    return { ...NOTHING, ...kept };
  } catch {
    return NOTHING;
  }
}

export function keep(spaceKey: string, changes: Partial<Kept>): Kept {
  const kept = { ...readKept(spaceKey), ...changes };
  localStorage.setItem(placeFor(spaceKey), JSON.stringify(kept));
  return kept;
}

const isIphone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  // An iPad says it is a Mac, but no Mac has a touch screen.
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const onHomeScreen = () =>
  ("standalone" in navigator && navigator.standalone === true) ||
  matchMedia("(display-mode: standalone)").matches;

const canNotify = () =>
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

async function pushManager(): Promise<PushManager> {
  await navigator.serviceWorker.register("/sw.js");
  const ready = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((resolve) => setTimeout(resolve, READY_MS, null)),
  ]);
  if (!ready) throw new Error("The app's background script did not start");
  return ready.pushManager;
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  return canNotify() ? (await pushManager()).getSubscription() : null;
}

/** Everything the page needs to know about the phone it is open on. */
export async function lookAtPhone(spaceKey: string): Promise<Phone> {
  const { on, kinds, test } = readKept(spaceKey);
  return {
    isIphone: isIphone(),
    onHomeScreen: onHomeScreen(),
    canNotify: canNotify(),
    permission: canNotify() ? Notification.permission : "default",
    on,
    kinds,
    // iPhones don't say when they drop a connection, so ask every time.
    connected: on && Boolean(await currentSubscription()),
    test,
  };
}

const keyBytes = (key: string) =>
  Uint8Array.from(atob(key.replaceAll("-", "+").replaceAll("_", "/")), (char) =>
    char.charCodeAt(0),
  );

/** The subscription as plain data, to hand to the server. */
export function asData(subscription: PushSubscription): Subscription {
  const { endpoint, keys } = subscription.toJSON();
  return {
    endpoint: endpoint ?? "",
    keys: { p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "" },
  };
}

/** Connects this phone to the app's push identity, or finds it connected. */
export async function subscribe(publicKey: string): Promise<Subscription> {
  const manager = await pushManager();
  const key = keyBytes(publicKey);
  let current = await manager.getSubscription();
  const theirs = current?.options.applicationServerKey;
  // One made under an older key is no use to this server.
  if (theirs && String(new Uint8Array(theirs)) !== String(key)) {
    await current?.unsubscribe();
    current = null;
  }
  current ??= await manager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: key,
  });
  return asData(current);
}

async function note<T>(kind: "arrived" | "tapped", id: string) {
  const cache = await caches.open(NOTES);
  const kept = await cache.match(`/${kind}/${id}`);
  return kept ? ((await kept.json()) as T) : null;
}

/** The test with what the background script has noted about it since. */
export async function lookAtTest(test: Test): Promise<Test> {
  const [arrived, tapped] = await Promise.all([
    note<{ at: number; inView: boolean }>("arrived", test.id),
    note("tapped", test.id),
  ]);
  return {
    ...test,
    arrivedAt: test.arrivedAt ?? arrived?.at ?? null,
    // Once the person has said it was locked, that stands.
    inView: test.arrivedAt ? test.inView : (arrived?.inView ?? false),
    tapped: test.tapped || tapped !== null,
  };
}

export const timeZoneHere = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;

/** What the server has to know about this phone, besides where to reach it. */
export const aboutPhone = (spaceKey: string) => ({
  timeZone: timeZoneHere(),
  kinds: readKept(spaceKey).kinds,
});

/** A tap older than this has been answered, or is no longer what they want. */
const TAP_LASTS_MS = 60_000;

/**
 * The page of a reminder that was just tapped, once. An iPhone can open the
 * app without going there, so the background script leaves the page here too.
 */
export async function takeTapped(): Promise<{
  open: string;
  at: number;
} | null> {
  if (!("caches" in window)) return null;
  const cache = await caches.open(NOTES);
  const left = await cache.match("/tapped-last");
  if (!left) return null;
  await cache.delete("/tapped-last");
  const tapped: { open: string; at: number } = await left.json();
  return Date.now() - tapped.at < TAP_LASTS_MS ? tapped : null;
}
