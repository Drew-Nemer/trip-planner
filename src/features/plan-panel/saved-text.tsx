"use client";

import { type ComponentProps, useEffect, useRef, useState } from "react";
import { Field } from "@/components/field";
import { useEdits } from "./use-plan-edits";

type Shared = {
  label: string;
  hint?: string;
  value: string | null;
  /** Saves it. False when that did not work. */
  onSave: (value: string | null) => Promise<boolean>;
  placeholder?: string;
  maxLength: number;
  /** The cursor is in it as it opens. */
  leads?: boolean;
  /** The label is only read aloud, where the field stands for itself. */
  bare?: boolean;
  className?: string;
};

/**
 * One thing typed about a plan. It saves itself: on Enter, on leaving the
 * field, on closing the card, on switching to another app. When a save fails
 * the words stay where they are, with a button to try again.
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
  ...input
}: Shared & {
  /** Room for a few lines, as for a note. Enter then starts a new one. */
  lines?: number;
} & Pick<
    ComponentProps<"input">,
    "type" | "inputMode" | "autoCapitalize" | "autoComplete" | "list"
  >) {
  const { addDraft } = useEdits();
  const [typed, setTyped] = useState(value ?? "");
  const [failed, setFailed] = useState(false);
  const latest = useRef(typed);
  const kept = useRef(value ?? "");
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
    saving.current = save.current(next || null);
    const worked = await saving.current;
    if (!worked) {
      kept.current = was;
      saving.current = Promise.resolve(true);
    }
    setFailed(!worked);
    return worked;
  });
  useEffect(() => addDraft(commit.current), [addDraft]);

  const shared = {
    // The keyboard comes up because the row was tapped to type in it.
    ref: (node: HTMLElement | null) => {
      if (node && leads && !node.dataset.led) {
        node.dataset.led = "yes";
        node.focus();
      }
    },
    value: typed,
    placeholder,
    maxLength,
    className: `input ${className}`,
    onBlur: () => void commit.current(),
    onChange: (event: { target: { value: string } }) => {
      latest.current = event.target.value;
      setTyped(event.target.value);
    },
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
        if (event.key === "Enter") event.currentTarget.blur();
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
