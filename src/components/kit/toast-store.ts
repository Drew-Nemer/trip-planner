// The one notice the app shows after it has done something: what happened,
// and a way to take it back. Kept apart from the component that draws it so
// any code can call `toast()` and so the rules can be tested.

export type ToastAction = {
  /** One word where possible: "Undo", "Retry". */
  label: string;
  onClick: () => unknown;
};

export type ToastOptions = {
  action?: ToastAction;
  /** A second button before it, such as "Edit" for what was just packed. */
  more?: ToastAction;
  /** `problem` is for something that did not work, such as a failed save. */
  tone?: "plain" | "problem";
  /**
   * How long it stays, in milliseconds. With something to press that counts
   * from the next tap elsewhere: until then it waits.
   */
  duration?: number;
};

export type ToastItem = {
  id: number;
  text: string;
  tone: "plain" | "problem";
  duration: number;
  /** It has something to press, and nothing else was tapped since it came. */
  isWaiting: boolean;
  /** One was up already, so only the words change and nothing moves in. */
  takesOver: boolean;
  action?: ToastAction;
  more?: ToastAction;
};

/** Long enough to read a short line, or to come back to its Undo. */
export const TOAST_MS = 4000;
/** For a long line. Also how quickly the same thing again adds to a notice. */
export const TOAST_WITH_ACTION_MS = 10_000;
/** Away from the app for longer than a phone call: what was done is long past. */
export const AWAY_MS = 5 * 60_000;

let current: ToastItem | null = null;
/** Whether anything else was tapped or typed since it came. */
let isPast = false;
let lastId = 0;
const listeners = new Set<() => void>();

function show(next: ToastItem | null) {
  current = next;
  for (const listener of listeners) listener();
}

function set(next: ToastItem | null) {
  isPast = false;
  show(next);
}

/**
 * Shows a notice. Only one shows at a time: a new one takes the place of
 * the one before, so notices never pile up over the page. One with something
 * to press stays until people have gone on to something else: whoever looks up
 * for a while still finds the Undo.
 *
 *     toast("Passport moved to Carry-on", {
 *       action: { label: "Undo", onClick: () => moveBack() },
 *     });
 */
export function toast(text: string, options: ToastOptions = {}): number {
  lastId += 1;
  set({
    id: lastId,
    text,
    tone: options.tone ?? "plain",
    duration: options.duration ?? TOAST_MS,
    isWaiting: options.action !== undefined,
    takesOver: current !== null,
    action: options.action,
    more: options.more,
  });
  return lastId;
}

let gathered: {
  id: number;
  kind: string;
  undos: (() => unknown)[];
  at: number;
} | null = null;

/**
 * Says what was just done and offers Undo. Doing the same kind of thing again
 * right after adds to it, so one Undo takes back all that the notice names:
 *
 *     toastUndo({
 *       kind: "packed",
 *       words: (count) => (count === 1 ? `${name} is packed` : `${count} packed`),
 *       undo: () => unpack(id),
 *     });
 */
export function toastUndo({
  kind,
  words,
  undo,
}: {
  kind: string;
  /** What the notice says for this many of them. */
  words: (count: number) => string;
  undo: () => unknown;
}) {
  const now = Date.now();
  const before =
    gathered?.kind === kind &&
    gathered.id === current?.id &&
    now - gathered.at < TOAST_WITH_ACTION_MS
      ? gathered.undos
      : [];
  const undos = [...before, undo];
  const id = toast(words(undos.length), {
    action: {
      label: "Undo",
      // The last one first, the way it was done.
      onClick: () => Promise.all(undos.toReversed().map((back) => back())),
    },
  });
  gathered = { id, kind, undos, at: now };
}

/** Takes the notice away. With an id, only if that one is still showing. */
export function dismissToast(id?: number) {
  if (current === null) return;
  if (id !== undefined && current.id !== id) return;
  set(null);
}

/** Something else on the page is being tapped or typed in. */
export function wentOn() {
  isPast = true;
}

/** That tap is done, and was no scrolling: the notice has waited long enough. */
export function stopWaiting() {
  if (current?.isWaiting) show({ ...current, isWaiting: false });
}

/**
 * Another page or panel opens. A notice about something before that would only
 * cover what is new there, so it goes. One that came with it, such as "This is
 * the copy" on the way to that copy, stays.
 */
export function leaveToastBehind() {
  if (isPast) dismissToast();
}

/**
 * The app is in front again after this many milliseconds. After a while an
 * Undo is about something long past, and others may have built on it since, so
 * it goes. What still needs people stays: an Undo that found no signal, and
 * words that are not saved yet.
 */
export function backAfter(away: number) {
  if (away < AWAY_MS || current?.tone === "problem") return;
  if (current?.action?.label === "Undo") dismissToast();
}

export function currentToast(): ToastItem | null {
  return current;
}

export function subscribeToasts(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
