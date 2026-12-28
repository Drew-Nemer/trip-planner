"use client";

import { type ReactNode, useId, useOptimistic, useTransition } from "react";
import { saved } from "@/components/save-failed";
import { Switch } from "@/components/ui/switch";

/**
 * Pets on or off, for the household or for one trip: a heading with a
 * switch beside it, and under it whichever side is showing. It flips the
 * moment it is tapped, then saves. Off only hides: nothing is deleted.
 */
export function PetsOnOff({
  on,
  onChange,
  name,
  label,
  title,
  whenOn,
  whenOff,
}: {
  on: boolean;
  onChange: (next: boolean) => Promise<unknown>;
  /** What the switch controls, for screen readers. */
  name: string;
  /** The words beside the switch. Left out, it reads On or Off. */
  label?: string;
  /** The heading the switch sits beside. */
  title: ReactNode;
  whenOn: ReactNode;
  whenOff: ReactNode;
}) {
  const [shown, setShown] = useOptimistic(on);
  const [, startTransition] = useTransition();
  const id = useId();

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        {title}
        <label
          htmlFor={id}
          className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2.5 text-sm text-muted-foreground"
        >
          {label ?? (shown ? "On" : "Off")}
          <Switch
            id={id}
            checked={shown}
            aria-label={name}
            onCheckedChange={(next) =>
              startTransition(async () => {
                setShown(next);
                await saved(() => onChange(next));
              })
            }
          />
        </label>
      </div>
      {shown ? whenOn : whenOff}
    </>
  );
}
