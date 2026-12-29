"use client";

import { useOptimistic, useTransition } from "react";
import { saved } from "@/components/save-failed";

/**
 * One thing on a pet's list. A tap anywhere on it says it is ready, and the
 * next tap takes that back. It changes at once, then saves.
 */
export function ReadyToggle({
  name,
  ready,
  onChange,
}: {
  name: string;
  ready: boolean;
  onChange: (next: boolean) => Promise<unknown>;
}) {
  const [shown, setShown] = useOptimistic(ready);
  const [, startTransition] = useTransition();

  return (
    <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl px-2.5 hover:bg-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-[-2px]">
      <input
        type="checkbox"
        className="peer sr-only"
        aria-label={`${name} ready`}
        checked={shown}
        onChange={() =>
          startTransition(async () => {
            setShown(!shown);
            await saved(() => onChange(!shown));
          })
        }
      />
      <span
        aria-hidden
        className="size-3.5 shrink-0 rounded-full border-2 border-(--to-pack,var(--destructive)) transition-colors peer-checked:border-pine peer-checked:bg-pine"
      />
      <span className="as-typed min-w-0 py-2 font-semibold break-words transition-colors peer-checked:font-medium peer-checked:text-muted-foreground">
        {name}
      </span>
    </label>
  );
}
