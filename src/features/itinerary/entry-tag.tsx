"use client";

import { Ticket, TicketCheck } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { saved } from "@/components/save-failed";

/**
 * What a plan needs to get in: a lift ticket, a timed entry, a pass. One tap
 * marks it as in hand, and another takes that back.
 */
export function EntryTag({
  entry,
  ready,
  onChange,
}: {
  entry: string;
  ready: boolean;
  onChange: (next: boolean) => Promise<unknown>;
}) {
  const [shown, setShown] = useOptimistic(ready);
  const [, startTransition] = useTransition();
  const Icon = shown ? TicketCheck : Ticket;

  return (
    <button
      type="button"
      aria-pressed={shown}
      title={shown ? "You have this. Tap to undo." : "Tap once you have this"}
      className={`plan-link cursor-pointer ${
        shown ? "text-pine-deep" : "text-clay ring-1 ring-clay/40 ring-inset"
      }`}
      onClick={() =>
        startTransition(async () => {
          setShown(!shown);
          await saved(() => onChange(!shown));
        })
      }
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="max-w-44 truncate">{entry}</span>
      <span className={shown ? "sr-only" : "text-xs font-normal"}>
        {shown ? "in hand" : "to get"}
      </span>
    </button>
  );
}
