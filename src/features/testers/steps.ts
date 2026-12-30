/** One thing a tester did, as it is sent and kept. */
export type Step = {
  /** One stretch of using the app, and which step of it this is. */
  visit: string;
  n: number;
  day: string;
  /** Milliseconds since the visit began. The hour of the day is not kept. */
  at: number;
  /** A tablet's width or more. */
  wide: boolean;
  did: Did;
  screen: string;
  /** The panel that lay over it. */
  panel?: string;
  what?: string;
};

export const DID = [
  /** A screen came, and the same when Back brought it. */
  "open",
  "back",
  /** Something was tapped that does something, and something that doesn't. */
  "tap",
  "nothing",
  /** A panel opened over the screen, and closed again. */
  "panel",
  "shut",
] as const;
export type Did = (typeof DID)[number];

/** How many are sent at once, and how many wait on a phone without signal. */
export const AT_ONCE = 200;
export const WAITING = 600;

export type StepsAnswer = {
  /** Whether this phone's person is a tester, and has it on. */
  on: boolean;
};

export const stepsAddress = (spaceKey: string) => `/s/${spaceKey}/steps`;
