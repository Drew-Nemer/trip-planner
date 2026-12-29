"use client";

import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { type Kept, type SaveWords, useSavedWords } from "./kit/panel-words";

/**
 * Words in a small panel that save themselves, on leaving the field or
 * closing the panel. It grows with what is typed, unless it is for one line.
 */
export function SavedField({
  label,
  value,
  placeholder,
  max,
  oneLine = false,
  numeric = false,
  isOnly = false,
  startsTyping = false,
  kept,
  onSave,
  className,
}: {
  label: string;
  value: string | null;
  /** An example. */
  placeholder: string;
  max: number;
  /** Enter is done, instead of a new line. */
  oneLine?: boolean;
  /** Brings up the keys for a number. */
  numeric?: boolean;
  /** The panel is only this one line, so Enter closes it as well. */
  isOnly?: boolean;
  /** Has the keyboard as soon as the panel opens. */
  startsTyping?: boolean;
  kept: Kept;
  onSave: SaveWords;
  className?: string;
}) {
  const field = useSavedWords(value ?? "", onSave, kept);
  const props = {
    "aria-label": label,
    "data-typed-first": startsTyping || undefined,
    value: field.words,
    placeholder,
    maxLength: max,
    inputMode: numeric ? ("numeric" as const) : undefined,
    autoComplete: "off",
    className: cn(
      "as-typed block w-full bg-transparent text-base leading-6 font-medium placeholder:text-muted-foreground",
      className,
    ),
    onChange: ({ target }: { target: { value: string } }) =>
      field.type(target.value),
    onBlur: () => void field.save(),
  };
  return oneLine ? (
    <input
      {...props}
      enterKeyHint="done"
      onKeyDown={async ({ key, currentTarget }) => {
        if (key !== "Enter") return;
        if (!isOnly) currentTarget.blur();
        else if (await field.save()) currentTarget.closest("dialog")?.close();
      }}
    />
  ) : (
    <textarea
      {...props}
      rows={1}
      className={cn(props.className, "field-sizing-content resize-none")}
    />
  );
}

/** A field with its name in front of it, for a panel with a few of them. */
export function FieldRow(
  field: Omit<ComponentProps<typeof SavedField>, "className">,
) {
  return (
    <div className="flex gap-3 rounded-2xl px-3.5 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2">
      <span
        aria-hidden
        className="w-26 shrink-0 py-2.5 text-[15px] leading-6 font-bold"
      >
        {field.label}
      </span>
      <SavedField
        {...field}
        className="max-h-40 min-h-11 min-w-0 flex-1 py-2.5 outline-none"
      />
    </div>
  );
}

/** A field that stands by itself in a small panel. */
export const FIELD_BOX =
  "min-h-11 rounded-2xl bg-white px-3.5 py-2.5 outline-offset-0";
