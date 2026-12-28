"use client";

import { type ReactNode, useOptimistic, useTransition } from "react";
import { saved } from "./save-failed";

/** A chip that switches on or off the moment it is tapped, then saves. */
export function ToggleChip({
  on,
  onChange,
  children,
}: {
  on: boolean;
  onChange: (next: boolean) => Promise<unknown>;
  children: ReactNode;
}) {
  const [shown, setShown] = useOptimistic(on);
  const [, startTransition] = useTransition();

  return (
    <button
      type="button"
      aria-pressed={shown}
      className={`chip cursor-pointer ${shown ? "chip-on" : "hover:border-pine/40"}`}
      onClick={() =>
        startTransition(async () => {
          setShown(!shown);
          await saved(() => onChange(!shown));
        })
      }
    >
      {children}
    </button>
  );
}
