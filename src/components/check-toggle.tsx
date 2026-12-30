"use client";

import { Check } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { saved } from "./save-failed";

/** A round checkbox that flips the moment it is tapped, then saves. */
export function CheckToggle({
  checked,
  onChange,
  label,
  kept = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => Promise<unknown>;
  /** `onChange` keeps it on this phone, so there is no save to wait for. */
  kept?: boolean;
  /** What is being ticked off, for screen readers. */
  label: string;
}) {
  const [shown, setShown] = useOptimistic(checked);
  const [, startTransition] = useTransition();

  return (
    <label className="grid size-11 shrink-0 cursor-pointer place-items-center">
      <input
        type="checkbox"
        className="peer sr-only"
        aria-label={label}
        checked={shown}
        onChange={() =>
          startTransition(async () => {
            setShown(!shown);
            if (kept) await onChange(!shown);
            else await saved(() => onChange(!shown));
          })
        }
      />
      <span
        className={`grid size-6 place-items-center rounded-full border-2 transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring ${
          shown
            ? "border-brand bg-brand text-brand-foreground"
            : "border-muted-foreground/50 bg-white"
        }`}
      >
        {shown && <Check className="size-4" strokeWidth={3} />}
      </span>
    </label>
  );
}
