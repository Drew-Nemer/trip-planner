/**
 * Something done on this phone, such as a tap at checkout. It is kept here
 * first and sent to the app behind it, so it works the same with signal and
 * without. Of two for the same key only the newest counts.
 */
export type Kept<Value> = {
  value: Value;
  /** When it was done, in milliseconds by this phone's own clock. */
  at: number;
  /** Once the app has it: when it was saved, by the app's clock. */
  saved?: string;
};

export type Box<Value> = Readonly<Record<string, Kept<Value>>>;

/** One of them on its way to the app. */
export type Sent<Value> = Pick<Kept<Value>, "value" | "at">;

/** What the phone sends. `sentAt` is by the same clock as each `at`. */
export type BoxMessage<Value> = { sentAt: number; kept: Sent<Value>[] };

/** What the app answers: what its clock says now. */
export type BoxAnswer = { saved: string };

/** Most in one message. More than this go in the next one. */
export const MOST_KEPT = 500;

/** When something counts from, by the app's clock, which is this far ahead. */
export const madeAt = (
  { at }: Pick<Kept<unknown>, "at">,
  ahead: number,
  now: number,
): string => new Date(Math.min(at + ahead, now)).toISOString();

/** The box with some things done just now. */
export function putting<Value>(
  box: Box<Value>,
  values: Record<string, Value>,
  now: number,
): Box<Value> {
  const next = { ...box };
  for (const [key, value] of Object.entries(values)) {
    const before = box[key];
    next[key] = {
      value,
      // Done twice within one millisecond, the second is still the newer.
      at: Math.max(now, (before?.at ?? 0) + 1),
    };
  }
  return next;
}

export type Waiting<Value> = [key: string, kept: Kept<Value>][];

export const waitingIn = <Value>(box: Box<Value>): Waiting<Value> =>
  Object.entries(box).filter(([, { saved }]) => !saved);

/** The box once the app has these. One done again since then still waits. */
export function settled<Value>(
  box: Box<Value>,
  sent: Waiting<Value>,
  { saved }: BoxAnswer,
): Box<Value> {
  const next = { ...box };
  for (const [key, was] of sent) {
    const now = next[key];
    if (now?.at === was.at) next[key] = { ...now, saved };
  }
  return next;
}

/**
 * The box once a message is over, whether it got through or not. A slow line
 * makes the app's clock look further ahead than it is, by at most as long as
 * the message `took`. What was done again meanwhile moves by as much, or it
 * could seem to have come before what it replaced.
 */
export function inOrder<Value>(
  box: Box<Value>,
  sent: Waiting<Value>,
  took: number,
): Box<Value> {
  const next = { ...box };
  for (const [key, was] of sent) {
    const now = next[key];
    if (now && now.at !== was.at) {
      next[key] = { ...now, at: Math.max(now.at, was.at + took + 1) };
    }
  }
  return next;
}

/** The box without these, unless they were done again since. */
export function without<Value>(
  box: Box<Value>,
  some: Waiting<Value>,
): Box<Value> {
  const gone = new Map(some.map(([key, { at }]) => [key, at]));
  return Object.fromEntries(
    Object.entries(box).filter(([key, { at }]) => gone.get(key) !== at),
  );
}

/**
 * How long something the app has is still kept here. Until then a page that
 * was saved before it shows it all the same.
 */
const KEPT_MS = 14 * 24 * 60 * 60 * 1000;

export const stillOfUse = <Value>(box: Box<Value>, now: number): Box<Value> =>
  Object.fromEntries(
    Object.entries(box).filter(
      ([, { saved, at }]) => !saved || now - at < KEPT_MS,
    ),
  );

/**
 * What a page does not know yet: what still waits, and what was saved after
 * the page was read. After that the page knows better, because someone else
 * may have changed the same thing since.
 */
export const newsFor = <Value>(box: Box<Value>, readAt: string): Value[] =>
  Object.values(box)
    .filter(({ saved }) => !saved || Date.parse(saved) >= Date.parse(readAt))
    .map(({ value }) => value);

/** Reads what the phone kept. Anything it can't make sense of is left out. */
export function readBox<Value>(
  text: string | null,
  isValue: (value: unknown) => value is Value,
): Box<Value> {
  if (!text) return {};
  const isTime = (time: unknown) =>
    time === undefined ||
    (typeof time === "string" && Number.isFinite(Date.parse(time)));
  try {
    return Object.fromEntries(
      Object.entries(JSON.parse(text) as Record<string, Kept<Value>>).filter(
        ([, kept]) =>
          isValue(kept?.value) &&
          Number.isFinite(kept.at) &&
          isTime(kept.saved),
      ),
    );
  } catch {
    return {};
  }
}
