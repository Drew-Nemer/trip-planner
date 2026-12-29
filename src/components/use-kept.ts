import {
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { type Kept, keepTyped, offerTyped, readTyped } from "./kept-typing";
import { toast } from "./kit/toast-store";

const lines = new Map<string, string>();
const listeners = new Set<() => void>();

function follow(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

function lineOf(part: string): string {
  const known = lines.get(part);
  if (known !== undefined) return known;
  const line = readTyped(part)?.text ?? "";
  lines.set(part, line);
  return line;
}

/**
 * The words in a line that is typed in, like `useState("")`, but they are
 * still there after the page was loaded afresh. Empty it as soon as what it
 * says is sent, or a reload in between would add it twice.
 *
 *     const [value, setValue] = useKeptLine(`pack-${tripId}`);
 */
export function useKeptLine(part: string) {
  const value = useSyncExternalStore(
    follow,
    () => lineOf(part),
    // The server can't know what this phone kept.
    () => "",
  );
  const setValue = useCallback(
    (next: SetStateAction<string>) => {
      const line = typeof next === "function" ? next(lineOf(part)) : next;
      lines.set(part, line);
      keepTyped(part, line);
      for (const notify of listeners) notify();
    },
    [part],
  );
  return [value, setValue] as const;
}

/**
 * For whoever holds a panel. When a page load closed it with words in it, a
 * notice offers to go on, once. `reopen` gives back what opens the panel on
 * them again, or null when that can't be done here.
 */
export function useGoOn(
  start: string,
  reopen: (part: string, kept: Kept) => (() => void) | null,
) {
  const latest = useRef(reopen);
  useEffect(() => {
    latest.current = reopen;
  });
  useEffect(() => {
    offerTyped(start, (part, kept) => {
      const onClick = latest.current(part, kept);
      if (!onClick) return false;
      toast("Not saved yet, but kept", { action: { label: "Go on", onClick } });
      return true;
    });
  }, [start]);
}
