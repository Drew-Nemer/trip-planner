"use client";

import { useOptimistic, useTransition } from "react";
import { saved } from "@/components/save-failed";
import type { PetCare } from "@/lib/database.types";
import { PET_CARE, PET_CARE_VALUES } from "./care";

/**
 * What happens to one pet on this trip: a sitter, coming along, or nothing
 * to arrange. It switches the moment it is tapped, then saves.
 */
export function CareSwitch({
  name,
  care,
  onChange,
}: {
  /** The pet's name, for screen readers. */
  name: string;
  care: PetCare;
  onChange: (next: PetCare) => Promise<unknown>;
}) {
  const [shown, setShown] = useOptimistic(care);
  const [, startTransition] = useTransition();

  return (
    <fieldset className="inline-flex max-w-full rounded-full border border-glass-border bg-glass-strong p-1">
      <legend className="sr-only">{name} on this trip</legend>
      {PET_CARE_VALUES.map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={value === shown}
          className={`min-h-9 cursor-pointer rounded-full px-3 text-sm max-[359px]:px-2.5 font-medium whitespace-nowrap transition-colors ${
            value === shown
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
          onClick={() => {
            if (value === shown) return;
            startTransition(async () => {
              setShown(value);
              await saved(() => onChange(value));
            });
          }}
        >
          {PET_CARE[value].label}
        </button>
      ))}
    </fieldset>
  );
}
