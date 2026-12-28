"use client";

import { Plus } from "lucide-react";
import { type ReactNode, useId, useRef, useState, useTransition } from "react";
import { saved } from "./save-failed";

/**
 * The one-line box for getting something out of your head: type, press
 * Enter, keep typing. The text stays put if saving fails.
 */
export function QuickAdd({
  onAdd,
  placeholder,
  label,
  aside,
  suggestions,
}: {
  onAdd: (text: string) => Promise<unknown>;
  placeholder: string;
  /** Accessible name for the input. */
  label: string;
  /** An extra control shown beside the input, such as who an item is for. */
  aside?: ReactNode;
  /** Offered as autocomplete while typing. */
  suggestions?: string[];
}) {
  const [value, setValue] = useState("");
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();

  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const text = value.trim();
        if (!text) return;
        setValue("");
        input.current?.focus();
        startTransition(async () => {
          // Put the words back if they did not save, unless more was typed.
          if (!(await saved(() => onAdd(text)))) setValue((now) => now || text);
        });
      }}
    >
      <input
        ref={input}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className="input flex-1"
        placeholder={placeholder}
        aria-label={label}
        enterKeyHint="done"
        autoComplete="off"
        list={suggestions ? listId : undefined}
      />
      {suggestions && (
        <datalist id={listId}>
          {suggestions.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>
      )}
      {aside}
      <button
        type="submit"
        aria-label="Add"
        disabled={pending && !value}
        className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-pine text-white hover:bg-pine-deep disabled:opacity-60"
      >
        <Plus className="size-5" />
      </button>
    </form>
  );
}
