import {
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import {
  holdSent,
  type Kept,
  keepTyped,
  offerTyped,
  readTyped,
  takeSent,
} from "./kept-typing";
import { dismissToast, TOAST_WITH_ACTION_MS, toast } from "./kit/toast-store";
import { saved } from "./save-failed";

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

function setLine(part: string, line: string) {
  lines.set(part, line);
  keepTyped(part, line);
  for (const notify of listeners) notify();
}

/** Puts words back in a kept line, unless there are others in it by now. */
export function backInLine(part: string, words: string): boolean {
  if (lineOf(part).trim()) return false;
  setLine(part, words);
  return true;
}

/**
 * The words in a line that is typed in, like `useState("")`, but they are
 * still there after the page was loaded afresh. Empty it as soon as what it
 * says is sent, or a reload in between would add it twice. `useSending` holds
 * the words from then on.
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
      setLine(part, typeof next === "function" ? next(lineOf(part)) : next);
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

/** Words that are in their line again, and what opens it if it is closed. */
type Back = { says: string; open?: () => void };
/** As much of a long line as a notice has room for. */
const MOST_SAID = 40;

/** Her words in a notice. What was tapped, not typed, has none. */
export function quoted(words: string, unsaid = "That"): string {
  const said = words.trim();
  if (!said) return unsaid;
  return `“${said.length > MOST_SAID ? `${said.slice(0, MOST_SAID).trim()}…` : said}”`;
}

/** Says that something may not be saved, with what opens it again. */
export const sayUnsure = (
  what: string,
  open?: () => void,
  again = "add it again",
) =>
  toast(`${what} may not be saved. Look before you ${again}.`, {
    tone: "problem",
    action: open && { label: "Go on", onClick: open },
    duration: TOAST_WITH_ACTION_MS,
  });

/**
 * Sends what a line says, which is emptied right away. The words are held on
 * this phone until they are saved, so they are not lost with an app that is
 * closed while a slow line still gives no answer. What did not save goes back
 * in the line at once, with a notice if that is closed, and what never got an
 * answer when the line is next here: it may have been saved after all.
 *
 * `bringBack` puts words in the line. While it holds others it returns null,
 * and they come after the next save.
 *
 *     const send = useSending(part, (words) =>
 *       backInLine(part, words) ? { says: words } : null,
 *     );
 *     setValue("");
 *     const worked = await send(words, () => addTodo(words));
 */
export function useSending(
  part: string,
  bringBack: (words: string) => Back | null,
) {
  const latest = useRef(bringBack);
  useEffect(() => {
    latest.current = bringBack;
  });
  const notice = useRef(0);
  const takeUp = useCallback(() => {
    const back = takeSent(part, (words) => latest.current(words));
    if (!back) return;
    notice.current = sayUnsure(quoted(back.says), back.open);
  }, [part]);
  useEffect(takeUp, [takeUp]);

  return useCallback(
    async (
      words: string,
      save: () => Promise<unknown>,
      /** For when more than the words has to come back. */
      bringAllBack?: () => Back | null,
    ): Promise<boolean> => {
      const held = holdSent(part, words);
      // They have looked, and add it again.
      dismissToast(notice.current);
      const arrive = async () => {
        await save();
        // Also when that was so late that nobody waited for it any more.
        held.drop();
      };
      try {
        if (await saved(arrive)) {
          // Once whoever sent this has said that it is saved.
          setTimeout(takeUp);
          return true;
        }
      } catch (move) {
        // Going on to another page is how some saves finish.
        held.drop();
        throw move;
      }
      const back = bringAllBack?.() ?? latest.current(words);
      if (!back) held.leave();
      else {
        held.drop();
        // Its line is closed, so nobody sees that the words are back in it.
        if (back.open) notice.current = sayUnsure(quoted(back.says), back.open);
      }
      return false;
    },
    [part, takeUp],
  );
}
