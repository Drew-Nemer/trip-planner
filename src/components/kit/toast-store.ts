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
let lastId = 0;
const listeners = new Set<() => void>();

function set(next: ToastItem | null) {
  current = next;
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

/** Takes the notice away. With an id, only if that one is still showing. */
export function dismissToast(id?: number) {
  if (current === null) return;
  if (id !== undefined && current.id !== id) return;
  set(null);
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
