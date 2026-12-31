/** What went wrong, something to look at, or the answer to what was asked. */
export type Note =
  | string
  | { hint: string }
  | { asked: string; answer: string };

export const SAID_MORE =
  "The words changed while they were read. Tap Next again.";
export const NO_SIGNAL =
  "No signal. Your words stay here and nothing is saved yet. Tap Next once you’re connected.";
export const NOT_READ =
  "That couldn’t be read just now. Your words stay here and nothing is saved yet. Tap Next again.";
export const IS_FULL = "That’s a lot at once. Tap Next, and then go on.";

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

/** While her words are read. Most are in three seconds. */
export const readingWords = (isLong: boolean) =>
  isLong ? "Still reading. Your words stay here…" : "Reading…";
/** After this it is said to go on. */
export const LONG_READ_MS = 4000;
