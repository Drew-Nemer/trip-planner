"use client";

import { Trash2 } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { formatWeekday } from "@/lib/dates";
import type { Idea } from "./ideas";
import { PartsOfDay } from "./parts-of-day";
import type { Spot } from "./place";

/**
 * A long row of days opens on the chosen one, not on the first. A frame
 * later, because the panel around it has no size before it is open.
 */
function openOnPicked(row: HTMLDivElement) {
  const frame = requestAnimationFrame(() => {
    const chip = row.querySelector(":checked")?.parentElement;
    if (!chip) return;
    row.scrollLeft = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
  });
  return () => cancelAnimationFrame(frame);
}

/**
 * Where an idea goes, without dragging: the best places first, and any day
 * and part of a day under them. One tap puts it there.
 */
export function WhereSheet({
  idea,
  days,
  onPick,
  onDelete,
}: {
  idea: Idea;
  days: string[];
  onPick: (spot: Spot) => void;
  onDelete: () => void;
}) {
  const [day, setDay] = useState(idea.suggestions[0]?.spot);
  const picked = day && "day" in day ? day.day : days[0];
  return (
    <div className="space-y-5">
      {idea.suggestions.length > 0 && (
        <div>
          <h3 className="field-label">Where it fits</h3>
          <ul className="space-y-2">
            {idea.suggestions.map(({ label, words, spot }) => (
              <li key={label}>
                <button
                  type="button"
                  onClick={() => onPick(spot)}
                  className="press flex min-h-15 w-full cursor-pointer items-center gap-3 rounded-2xl border border-line bg-card px-3 text-left hover:border-pine"
                >
                  <Image
                    src={idea.picture}
                    alt=""
                    unoptimized
                    className="size-9 shrink-0 object-contain"
                  />
                  <span className="as-typed min-w-0 flex-1">
                    <span className="block font-bold">{label}</span>
                    <span className="block text-sm text-muted-foreground">
                      {words}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {/* A fieldset grows with a long row of days unless it is told not to. */}
      <fieldset className="min-w-0">
        <legend className="field-label">Or pick a day</legend>
        {/* Relative, or the hidden radios of later days widen the panel. */}
        <div
          ref={openOnPicked}
          className="relative -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]"
        >
          {days.map((one) => (
            <label
              key={one}
              className="chip press min-h-11 shrink-0 cursor-pointer has-checked:border-foreground has-checked:font-semibold has-focus-visible:ring-2 has-focus-visible:ring-ring"
            >
              <input
                type="radio"
                name="idea-day"
                className="sr-only"
                checked={one === picked}
                onChange={() => setDay({ to: "day", day: one })}
              />
              {formatWeekday(one).slice(0, 3)} {Number(one.slice(8))}
            </label>
          ))}
        </div>
        <div className="mt-2.5">
          <PartsOfDay
            label={`When on ${formatWeekday(picked)}`}
            onPick={(at) => onPick({ to: "part", day: picked, at })}
          />
        </div>
      </fieldset>
      <button
        type="button"
        onClick={onDelete}
        className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <Trash2 className="size-4" aria-hidden />
        Delete this idea
      </button>
    </div>
  );
}
