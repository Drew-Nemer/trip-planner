import Link from "next/link";
import type { ComponentProps } from "react";
import type { Hearing } from "@/features/telling/actions";

/** What went wrong, something to look at, or the answer to what was asked. */
export type Note =
  | string
  | { hint: string }
  | { asked: string; answer: string }
  /** With the outfit whose lock is in the way. */
  | { hint: string; locked: string };

export const SAID_MORE =
  "The words changed while they were read. Tap Next again.";
export const NO_SIGNAL =
  "No signal. Your words stay here and nothing is saved yet. Tap Next once you’re connected.";
export const NOT_READ =
  "That couldn’t be read just now. Your words stay here and nothing is saved yet. Tap Next again.";
export const NOT_A_BOOKING =
  "Nothing in that looks like a booking. Paste the whole email, or type it in a few words.";
export const IS_FULL = "That’s a lot at once. Tap Next, and then go on.";

/** What to say where nothing she said can be done, and why. */
export function whyNot(
  { rest }: Hearing,
  asked: string,
  otherwise: string,
): Note {
  const why = new Set(rest.flatMap((one) => one.why ?? []));
  const said = [...why].join("\n") || otherwise;
  const locked = rest.find((one) => one.locked)?.locked;
  if (locked) return { hint: said, locked };
  // What is so already is as good as answered: there is nothing left to do.
  const isAnswer =
    why.size > 0 && rest.every((one) => one.isQuestion || one.isSo);
  return isAnswer ? { asked, answer: said } : said;
}

/** One line of it, under what is typed. */
export function NoteLine({ note }: { note: Note }) {
  const [words, look] =
    typeof note === "string"
      ? [note, "text-sm text-clay"]
      : "hint" in note
        ? [note.hint, "text-sm font-semibold text-muted-foreground"]
        : [note.answer, "text-base font-semibold whitespace-pre-line"];
  return (
    <p aria-live="polite" className={`as-typed px-1 ${look}`}>
      {words}
    </p>
  );
}

/** Where to undo the lock that is in the way. */
export const OpenOutfit = ({
  href,
  onLeave,
}: {
  href: ComponentProps<typeof Link>["href"];
  onLeave: () => void;
}) => (
  <Link
    href={href}
    onNavigate={onLeave}
    className="press grid min-h-11 place-items-center self-start rounded-2xl bg-[#302c7c]/8 px-4 text-[15px] font-extrabold text-[#302c7c]"
  >
    Open that outfit
  </Link>
);

/** While her words are read. Most are in three seconds. */
export const readingWords = (isLong: boolean) =>
  isLong ? "Still reading. Your words stay here…" : "Reading…";
/** After this it is said to go on. */
export const LONG_READ_MS = 4000;
