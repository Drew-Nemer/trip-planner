"use client";

import { Plus } from "lucide-react";
import { usePlanRun } from "./plan-notice";

/** "the lodge", "the hotel", or a plain phrase when the name says neither. */
function stayWord(name: string): string {
  const kind =
    /\b(lodge|hotel|inn|cabin|chalet|cottage|resort|hostel|motel|house|apartment|condo)\b/i.exec(
      name,
    )?.[1];
  return kind ? `the ${kind.toLowerCase()}` : "where you’re staying";
}

/**
 * One tap adds the trip back to where they are staying, at the end of the
 * day. The notice that says so can take it back.
 */
export function BackToStay({
  stay,
  onAdd,
  onUndo,
}: {
  /** The stay's name, without "Check in at". */
  stay: string;
  /** Adds the plan and gives back its id. */
  onAdd: () => Promise<string>;
  onUndo: (planId: string) => Promise<unknown>;
}) {
  const run = usePlanRun();
  return (
    <button
      type="button"
      data-tour="plan-back"
      className="plan-link min-h-11 cursor-pointer"
      onClick={() => {
        let added: string | null = null;
        run(
          `Added “Back to ${stay}”`,
          async () => {
            added = await onAdd();
          },
          async () => {
            if (added) await onUndo(added);
          },
        );
      }}
    >
      <Plus className="size-4 shrink-0" aria-hidden />
      Back to {stayWord(stay)}
    </button>
  );
}
