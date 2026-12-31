import type { ComponentProps, Ref } from "react";
import styles from "./add-panel.module.css";

/** From this many letters on, the line needs a smaller size to show them. */
const LONG_LINE = 18;
/** A paragraph said out loud, or a long list. `hear` takes as much. */
export const MOST_LETTERS = 4000;
/** More than this in one paste is a booking or a list, not a name. */
export const LONG_PASTE = 60;

export const isShortPaste = (raw: string) =>
  raw.trim().length <= LONG_PASTE && !/\n./.test(raw);

/**
 * What is typed or said in the panel. It grows with its words: the same ones
 * behind it, unseen, give it its height.
 */
export function TypedLine({
  ref,
  text,
  label,
  onKey,
  onDone,
  ...field
}: {
  ref: Ref<HTMLTextAreaElement>;
  text: string;
  /** What it is, for a screen reader: "A plan". */
  label: string;
  /** Any key at all, before it does what it does. */
  onKey?: () => void;
  /** The phone's own Done. */
  onDone: () => void;
} & Pick<ComponentProps<"textarea">, "placeholder" | "onChange" | "onPaste">) {
  return (
    <div
      data-words={text}
      className={`as-typed ${styles.words} ${text.length >= LONG_LINE ? styles.long : ""}`}
    >
      <textarea
        ref={ref}
        rows={1}
        value={text}
        aria-label={label}
        autoComplete="off"
        enterKeyHint="done"
        maxLength={MOST_LETTERS}
        onKeyDown={(event) => {
          onKey?.();
          // The Enter that ends a word in Japanese is not a Done.
          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          if (!event.repeat) onDone();
        }}
        {...field}
      />
    </div>
  );
}
