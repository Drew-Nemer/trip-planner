"use client";

import { Plus } from "lucide-react";
import { usePathname } from "next/navigation";
import { type ReactNode, useId, useRef, useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { saved } from "./save-failed";
import { useKeptLine } from "./use-kept";

/**
 * The piece being typed: what follows the last comma, without its number,
 * so "3 socks, 2 pan" is completing "pan".
 */
export function lastPiece(value: string) {
  const at =
    Math.max(
      value.lastIndexOf(","),
      value.lastIndexOf(";"),
      value.lastIndexOf("\n"),
    ) + 1;
  const piece = value.slice(at);
  const lead = piece.match(/^\s*(?:\d{1,2}\s*[x×]?\s+)?/)?.[0] ?? "";
  return { before: value.slice(0, at) + lead, typed: piece.slice(lead.length) };
}

/**
 * The one-line box for getting something out of your head: type, press
 * Enter, keep typing. The text stays put if saving fails.
 */
export function QuickAdd({
  onAdd,
  placeholder,
  label,
  aside,
  leads = false,
  line = false,
  suggestions,
  suggest,
  preview,
  empty,
  last = lastPiece,
  id,
}: {
  onAdd: (text: string) => Promise<unknown>;
  /** An example. A `line` shows its label there instead. */
  placeholder?: string;
  /** Accessible name for the input. */
  label: string;
  /** An extra control shown beside the input, such as who an item is for. */
  aside?: ReactNode;
  /**
   * For a box at the top of a panel: with a mouse, the cursor is in it as the
   * panel opens. A phone's keyboard would cover the rest, so it waits there.
   */
  leads?: boolean;
  /** The pale last row of a list, to type the next one without a panel. */
  line?: boolean;
  /** Offered as autocomplete while typing. */
  suggestions?: string[];
  /**
   * Guesses for the piece being typed, shown as chips under the box. A tap
   * on one adds everything typed so far with that guess in place.
   */
  suggest?: (typed: string) => string[];
  /** Shown under the box for the piece being typed, such as its picture. */
  preview?: (typed: string, line: string) => ReactNode;
  /** Shown there instead while nothing is being typed. */
  empty?: ReactNode;
  /** Finds the piece being typed, where more than a comma parts them. */
  last?: typeof lastPiece;
  /** For the input, so a button elsewhere can put the cursor in it. */
  id?: string;
}) {
  const pathname = usePathname();
  // The label may change while someone types, and the words stay.
  const [part] = useState(`line-${pathname} ${label}`);
  const [value, setValue] = useKeptLine(part);
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement | null>(null);
  const listId = useId();

  function add(text: string) {
    setValue("");
    input.current?.focus();
    startTransition(async () => {
      // Put the words back if they did not save, unless more was typed.
      if (!(await saved(() => onAdd(text)))) setValue((now) => now || text);
    });
  }

  const form = (
    <form
      className={
        line ? "flex min-h-14 items-center" : "flex items-center gap-2"
      }
      onSubmit={(event) => {
        event.preventDefault();
        const text = value.trim();
        if (text) add(text);
      }}
      onReset={() => setValue("")}
    >
      {line && (
        <span
          aria-hidden
          className="mx-2.5 grid size-6 shrink-0 place-items-center rounded-full border-2 border-muted-foreground/40 border-dashed text-muted-foreground"
        >
          {!value.trim() && <Plus className="size-3.5" strokeWidth={2.6} />}
        </span>
      )}
      <input
        ref={(element) => {
          input.current = element;
          if (leads && matchMedia("(pointer: fine)").matches) {
            element?.setAttribute("autofocus", "");
          }
        }}
        id={id}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className={
          line
            ? "min-h-11 min-w-0 flex-1 bg-transparent font-semibold outline-none placeholder:font-medium placeholder:text-muted-foreground"
            : "input min-w-0 flex-1"
        }
        placeholder={line ? label : placeholder}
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
        // Nothing to add yet: the line is for typing in, not another plus.
        hidden={line && !value.trim()}
        className={cn("btn-icon btn-primary", line ? "size-11" : "size-12")}
      >
        <Plus className="size-5" />
      </button>
    </form>
  );
  if (!suggest && !preview && !empty) return form;

  const { before, typed } = last(value);
  const guesses = suggest?.(typed) ?? [];
  return (
    <div>
      {form}
      {typed.trim() ? preview?.(typed.trim(), value) : empty}
      {guesses.length > 0 && (
        <ul
          aria-label="Suggestions"
          className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]"
        >
          {guesses.map((guess) => (
            <li key={guess} className="shrink-0">
              <button
                type="button"
                className="chip press cursor-pointer"
                // Keeps the keyboard up: the box never loses the cursor.
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => add(before + guess)}
              >
                <Plus className="size-3.5" aria-hidden />
                {guess}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
