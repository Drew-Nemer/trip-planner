import type { ReminderKind } from "@/lib/database.types";

/** Time to lock the phone before the test arrives. */
export const TEST_WAIT_SECONDS = 20;
/** After the due time, how long to wait for a tap before asking. */
const SETTLE_MS = 8000;

/** What the test says, so its picture on the page is what arrives. */
export const TEST = {
  title: "Test: reminders reach this phone",
  body: "A real one says, for example: Leave by 6:15 PM for dinner at Harrison’s. Tap to finish.",
};

/** The last test on this phone, and what became of it. */
export type Test = {
  id: string;
  due: number;
  arrivedAt: number | null;
  /** The app was open on the screen when it came, so it proves little. */
  inView: boolean;
  tapped: boolean;
  /** Asked only when it was not tapped: did it show up? */
  saw: boolean | null;
  /** Whether its words showed. "fine": hidden, and left that way. */
  words: "shown" | "hidden" | "fine" | null;
};

/** What the page knows about the phone it is open on. */
export type Phone = {
  isIphone: boolean;
  onHomeScreen: boolean;
  canNotify: boolean;
  permission: NotificationPermission;
  /** Whether someone turned reminders on here. */
  on: boolean;
  /** What it hears about while they are on. */
  kinds: ReminderKind[];
  /** Whether the phone still holds its side of the connection. */
  connected: boolean;
  test: Test | null;
};

export type ScreenName =
  | "computer"
  | "install"
  | "old-phone"
  | "off"
  | "dropped"
  | "blocked"
  | "wait"
  | "ask"
  | "words"
  | "covered"
  | "open"
  | "hidden"
  | "missing"
  | "works";

/** The one thing to show now. */
export function screenFor(phone: Phone, now: number): ScreenName {
  if (!phone.isIphone) return "computer";
  // iPhones allow notifications only to apps opened from the Home Screen.
  if (!phone.onHomeScreen) return "install";
  if (!phone.canNotify) return "old-phone";
  if (phone.permission === "denied") return "blocked";
  if (!phone.on) return "off";
  if (!phone.connected || phone.permission !== "granted") return "dropped";
  const { test } = phone;
  if (!test) return "off";
  if (test.arrivedAt && test.inView) return "open";
  if (test.tapped || test.saw) {
    if (test.words === null) return "words";
    return test.words === "hidden" ? "covered" : "works";
  }
  if (now < test.due + SETTLE_MS) return "wait";
  if (test.saw === null) return "ask";
  return test.arrivedAt ? "hidden" : "missing";
}

/** The line that always says whether reminders work, and if not, why not. */
export const STATUS: Record<ScreenName, string> = {
  computer: "Turned on from an iPhone",
  install: "Off, because the app isn’t on your Home Screen",
  "old-phone": "Off, because this iPhone doesn’t offer them",
  off: "Off",
  dropped: "Off, because the iPhone dropped the connection",
  blocked: "Off, because this iPhone is blocking them",
  wait: "On, test on its way",
  ask: "On, one question left",
  words: "On, one question left",
  covered: "On, but your iPhone hides the words",
  open: "On, not tested locked yet",
  hidden: "On, but a setting is hiding them",
  missing: "On, but the test didn’t arrive",
  works: "On and working",
};

/** "0:20" */
export function countdown(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
