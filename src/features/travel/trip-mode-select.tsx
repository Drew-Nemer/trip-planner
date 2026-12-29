"use client";

import { ChevronDown } from "lucide-react";
import { useTransition } from "react";
import { saved } from "@/components/save-failed";
import { SETTING_ROW } from "@/features/stops/stops-strip";
import type { TravelMode } from "@/lib/database.types";
import { TRAVEL_MODE_VALUES, TRAVEL_MODES } from "./modes";

/**
 * How the travellers usually get around on this trip, as a line that opens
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
      className={`${SETTING_ROW} rounded-lg focus-within:outline-2 focus-within:outline-ring ${pending ? "opacity-60" : ""}`}
      title="How you usually get around on this trip"
    >
      <Icon className="size-5 shrink-0" aria-hidden />
      <span className="sr-only">Usually getting around by</span>
      {/* Says what the line sets: "Usually by car", "Usually on foot". */}
      <span aria-hidden className="flex-1">
        Usually {mode === "drive" ? "by car" : TRAVEL_MODES[mode].by}
      </span>
      <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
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
