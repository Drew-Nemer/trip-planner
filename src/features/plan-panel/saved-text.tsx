"use client";

import {
  type ComponentProps,
  type Ref,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Field } from "@/components/field";
import { dropTyped, keepTyped, readTyped } from "@/components/kept-typing";
import { bothNotes } from "@/features/outfits/both-notes";
import { useEdits } from "./use-plan-edits";

type Shared = {
  label: string;
  hint?: string;
  value: string | null;
  /**
   * Saves it. False when that did not work. `was` is what stood there when
   * the typing began, and `now` what stands there after it, for a note that
   * keeps another person's words as well.
   */
  onSave: (
    value: string | null,
    was: string,
  ) => Promise<boolean | { now: string }>;
  placeholder?: string;
  maxLength: number;
  /** The cursor is in it as it opens. */
  leads?: boolean;
  /** The label is only read aloud, where the field stands for itself. */
  bare?: boolean;
  className?: string;
};

export type SavedTextHandle = {
  /** Shows words that were saved some other way, such as with a tap. */
  show: (text: string) => void;
  /** Saves what is typed so far. */
  save: () => Promise<boolean>;
};

/**
 * One thing typed about a plan. It saves itself: on Enter, on leaving the
 * field, on closing the card, on switching to another app. When a save fails
 * the words stay where they are, with a button to try again. Until then they
 * are kept on this phone too, for when the page is loaded afresh.
 */
export function SavedText({
  label,
  hint,
  value,
  onSave,
  placeholder,
  maxLength,
  leads = false,
  bare = false,
  className = "",
  lines,
  onType,
  onEnter,
  ref,
  ...input
}: Shared & {
  /** Room for a few lines, as for a note. Enter then starts a new one. */
  lines?: number;
  onType?: (text: string) => void;
  /** Says whether it takes the words. They then wait, typed but not saved. */
  onEnter?: (text: string) => boolean;
  ref?: Ref<SavedTextHandle>;
} & Pick<
    ComponentProps<"input">,
    "type" | "inputMode" | "autoCapitalize" | "autoComplete" | "list"
  >) {
  const { addDraft, here } = useEdits();
  const [part] = useState(here + label);
  /** What was typed before the page went, if that was not saved. */
  const [before, setBefore] = useState(() => readTyped(part));
  // Unless someone else has changed it since: then theirs stands. Asked once:
  // it may also be their own change, of which the page hears only later.
  const [isTheirs] = useState(before !== null && before.was !== (value ?? ""));
  const [typed, setTyped] = useState(
    (isTheirs ? null : before?.text) ??
      // More about it goes on a line of its own, not onto the end of the last.
      (lines && leads && value ? `${value}\n` : (value ?? "")),
  );
  const [failed, setFailed] = useState(false);
  const latest = useRef(typed);
  const kept = useRef(value ?? "");
  const type = (text: string) => {
    latest.current = text;
    setTyped(text);
    keepTyped(part, text, { was: kept.current });
    setBefore(null);
    onType?.(text);
  };
  const save = useRef(onSave);
  useEffect(() => {
    save.current = onSave;
  });

  /** How the last save goes, for whoever asks while it is under way. */
  const saving = useRef(Promise.resolve(true));

  const commit = useRef(async () => {
    const next = latest.current.trim();
    const was = kept.current;
    if (next === was) return saving.current;
    // Said first, so that leaving the field after Enter doesn't save twice.
    kept.current = next;
    const result = save.current(next || null, was);
    saving.current = result.then(Boolean);
    const worked = await saving.current;
    const kind = await result;
    // Never over what was typed since. That goes with the next save.
    if (typeof kind === "object" && latest.current.trim() === next) {
      kept.current = kind.now;
      latest.current = kind.now;
      setTyped(kind.now);
    }
    if (!worked) {
      kept.current = was;
      saving.current = Promise.resolve(true);
    }
    // More may have been typed while it was on its way.
    keepTyped(part, latest.current, { was: kept.current });
    setFailed(!worked);
    return worked;
  });
  useEffect(() => addDraft(commit.current), [addDraft]);
  useImperativeHandle(
    ref,
    () => ({
      show: (text) => {
        latest.current = text;
        kept.current = text;
        setTyped(text);
        setBefore(null);
        setFailed(false);
        dropTyped(part);
      },
      save: () => commit.current(),
    }),
    [part],
  );
  const waits = useRef(false);

  const shared = {
    // The keyboard comes up because the row was tapped to type in it.
    ref: (node: HTMLElement | null) => {
      if (node && leads && !node.dataset.led) {
        node.dataset.led = "yes";
        node.focus({ preventScroll: true });
        if (node instanceof HTMLTextAreaElement) {
          // The browser would start in front of what is there.
          node.setSelectionRange(node.value.length, node.value.length);
          node.scrollTop = node.scrollHeight;
        }
      }
    },
    value: typed,
    placeholder,
    maxLength,
    className: `input ${className}`,
    onBlur: () => {
      if (!waits.current) void commit.current();
      waits.current = false;
    },
    onChange: (event: { target: { value: string } }) =>
      type(event.target.value),
  };
  const control = lines ? (
    <textarea {...shared} rows={lines} aria-label={bare ? label : undefined} />
  ) : (
    <input
      {...input}
      {...shared}
      aria-label={bare ? label : undefined}
      enterKeyHint="done"
      onKeyDown={(event) => {
        if (event.key !== "Enter") return;
        waits.current = onEnter?.(latest.current) ?? false;
        event.currentTarget.blur();
      }}
    />
  );
  return (
    <div>
      {bare ? (
        control
      ) : (
        <Field label={label} hint={hint}>
          {control}
        </Field>
      )}
      {isTheirs && before && before.text.trim() !== typed.trim() && (
        <button
          type="button"
          className="as-typed min-h-11 max-w-full cursor-pointer truncate text-left text-sm font-bold underline underline-offset-4"
          onClick={() =>
            type(
              // Into a note it comes beside what someone else wrote since.
              lines
                ? bothNotes(before.was, before.text.trim(), typed.trim())
                : before.text,
            )
          }
        >
          Not saved, but kept: {before.text}
        </button>
      )}
      {failed && (
        <button
          type="button"
          className="min-h-11 cursor-pointer text-sm font-bold text-destructive underline underline-offset-4"
          onClick={() => void commit.current()}
        >
          Not saved. Try again
        </button>
      )}
    </div>
  );
}
