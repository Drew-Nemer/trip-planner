"use client";

import { LOOSE_TIMES } from "@/features/itinerary/loose-time";

/** Any time, or a part of the day. One tap picks it. */
export function PartsOfDay({
  label,
  current,
  onPick,
}: {
  /** What is being picked, for screen readers. */
  label: string;
  /** The one it has now: its minutes, null for any time. */
  current?: number | null;
  onPick: (at: number | null) => void;
}) {
  const parts = [
    { key: "any", label: "Any time", at: null },
    ...LOOSE_TIMES.map(({ key, label, at }) => ({ key, label, at })),
  ];
  return (
    <ul aria-label={label} className="grid grid-cols-3 gap-2">
      {parts.map((part) => {
        const here = current !== undefined && part.at === current;
        return (
          <li key={part.key}>
            <button
              type="button"
              aria-pressed={current === undefined ? undefined : here}
              onClick={() => onPick(part.at)}
              className={`press min-h-12 w-full cursor-pointer rounded-xl border px-1 text-[0.9375rem] font-semibold ${
                here
                  ? "border-pine bg-pine/10 text-pine-deep"
                  : "border-line bg-card hover:border-pine"
              }`}
            >
              {part.label}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
