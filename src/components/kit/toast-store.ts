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
  /** `problem` is for something that did not work, such as a failed save. */
  tone?: "plain" | "problem";
  /** How long it stays, in milliseconds. */
  duration?: number;
};

export type ToastItem = {
  id: number;
  text: string;
  tone: "plain" | "problem";
  duration: number;
  action?: ToastAction;
};

/** Long enough to read a short line. */
export const TOAST_MS = 4000;
/** Longer when there is something to press, and it waits under a pointer. */
export const TOAST_WITH_ACTION_MS = 10_000;

let current: ToastItem | null = null;
/** Whether anything else was tapped or typed since it came. */
let isPast = false;
let lastId = 0;
const listeners = new Set<() => void>();

function set(next: ToastItem | null) {
  current = next;
  isPast = false;
  for (const listener of listeners) listener();
}

/**
 * Shows a notice. Only one shows at a time: a new one takes the place of
 * the one before, so notices never pile up over the page.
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
    duration:
      options.duration ?? (options.action ? TOAST_WITH_ACTION_MS : TOAST_MS),
    action: options.action,
  });
  return lastId;
}

let gathered: { id: number; kind: string; undos: (() => unknown)[] } | null =
  null;

/**
 * Says what was just done and offers Undo. Doing the same kind of thing again
 * while the notice is up adds to it, so one Undo takes back all that it names:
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
  const isMore = gathered?.kind === kind && gathered.id === current?.id;
  const undos = [...(isMore && gathered ? gathered.undos : []), undo];
  const id = toast(words(undos.length), {
    action: {
      label: "Undo",
      // The last one first, the way it was done.
      onClick: () => Promise.all(undos.toReversed().map((back) => back())),
    },
  });
  gathered = { id, kind, undos };
}

/** Takes the notice away. With an id, only if that one is still showing. */
export function dismissToast(id?: number) {
  if (current === null) return;
  if (id !== undefined && current.id !== id) return;
  set(null);
}

/** Something else on the page was tapped or typed in. */
export function wentOn() {
  isPast = true;
}

/**
 * Another page or panel opens. A notice about something before that would only
 * cover what is new there, so it goes. One that came with it, such as "This is
 * the copy" on the way to that copy, stays.
 */
export function leaveToastBehind() {
  if (isPast) dismissToast();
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
