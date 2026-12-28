"use client";

import { useTransition } from "react";
import { saved } from "@/components/save-failed";
import type { TravelMode } from "@/lib/database.types";
import { TRAVEL_MODE_VALUES, TRAVEL_MODES } from "./modes";

/**
 * How the travellers usually get around on this trip, as a chip that opens
 * the phone's own picker and saves on the pick. Every plan is reached this
 * way unless it says otherwise.
 */
export function TripModeSelect({
  mode,
  onChange,
}: {
  mode: TravelMode;
  onChange: (mode: TravelMode) => Promise<unknown>;
}) {
  const [pending, startTransition] = useTransition();
  const Icon = TRAVEL_MODES[mode].icon;
  return (
    <label
      className={`chip relative cursor-pointer ${pending ? "opacity-60" : ""}`}
      title="How you usually get around on this trip"
      data-tour="plan-travel-mode"
    >
      <Icon className="size-4 text-pine" aria-hidden />
      <span className="sr-only">Usually getting around by</span>
      {/* Says what the chip sets: "Usually by car", "Usually on foot". */}
      {/* Short on a phone, so the tools fit on the title's line. */}
      <span aria-hidden className="inline-block first-letter:uppercase">
        <span className="max-sm:hidden">Usually </span>
        {mode === "drive" ? "by car" : TRAVEL_MODES[mode].by}
      </span>
      <select
        className="absolute inset-0 size-full cursor-pointer opacity-0"
        value={mode}
        disabled={pending}
        onChange={(event) => {
          const picked = event.target.value as TravelMode;
          startTransition(async () => {
            await saved(() => onChange(picked));
          });
        }}
      >
        {TRAVEL_MODE_VALUES.map((value) => (
          <option key={value} value={value}>
            {TRAVEL_MODES[value].label}
          </option>
        ))}
      </select>
    </label>
  );
}
