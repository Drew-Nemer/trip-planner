"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { clampCount, parseCount } from "./count";

/**
 * How many of something: minus, the number, plus. The number can be typed.
 * It is a box with corners because it holds something you type, so it never
 * reads as a button or a view switch. Give it `onRemove` and, at the
 * smallest count, minus turns into "remove".
 *
 * It belongs in a details panel or a form, never on every row of a list:
 * a row shows "×3" after the name and nothing at all for one.
 */
export function Stepper({
  value,
  onChange,
  label,
  min = 1,
  max = 99,
  onRemove,
  className,
}: {
  value: number;
  onChange: (next: number) => void;
  /** What is being counted, for screen readers: "Wool socks". */
  label: string;
  min?: number;
  max?: number;
  /** Lets minus take the thing away once the count is at its smallest. */
  onRemove?: () => void;
  className?: string;
}) {
  const [typed, setTyped] = useState(String(value));
  useEffect(() => setTyped(String(value)), [value]);

  const atMin = value <= min;
  const removes = atMin && onRemove !== undefined;
  const set = (next: number) => onChange(clampCount(next, min, max));
  const button =
    "press grid size-11 shrink-0 cursor-pointer place-items-center rounded-[10px] text-foreground hover:bg-secondary disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent sm:size-9";

  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset draws its own frame; this is one small control
    <span
      role="group"
      aria-label={`How many: ${label}`}
      className={cn(
        "inline-flex items-center rounded-[12px] border border-input bg-glass-strong p-0.5",
        className,
      )}
    >
      <button
        type="button"
        className={cn(button, removes && "text-destructive")}
        aria-label={removes ? `Remove ${label}` : "One fewer"}
        disabled={atMin && !removes}
        onClick={() => (removes ? onRemove?.() : set(value - 1))}
      >
        {removes ? (
          <Trash2 className="size-4" aria-hidden />
        ) : (
          <Minus className="size-4" aria-hidden />
        )}
      </button>
      <input
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label={`Number of ${label}`}
        className="h-11 w-11 bg-transparent sm:h-9 sm:w-9 text-center text-base font-semibold tabular-nums outline-none focus-visible:rounded-md focus-visible:outline-2"
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        onFocus={(event) => event.target.select()}
        onBlur={() => {
          const next = parseCount(typed, value, min, max);
          setTyped(String(next));
          if (next !== value) onChange(next);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
          // Counts on from what is in the box, which may be typed but not
          // yet saved.
          event.preventDefault();
          const from = parseCount(typed, value, min, max);
          const next = clampCount(
            event.key === "ArrowUp" ? from + 1 : from - 1,
            min,
            max,
          );
          setTyped(String(next));
          if (next !== value) onChange(next);
        }}
      />
      <button
        type="button"
        className={button}
        aria-label="One more"
        disabled={value >= max}
        onClick={() => set(value + 1)}
      >
        <Plus className="size-4" aria-hidden />
      </button>
    </span>
  );
}
