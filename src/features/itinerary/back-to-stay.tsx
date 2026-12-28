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
      className="press as-typed inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-[0.875rem] border-[1.5px] border-dashed border-[#302c7c]/55 bg-white/80 pr-3.5 pl-2.5 text-sm font-bold text-[#302c7c]"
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
      <Plus className="size-4 shrink-0" strokeWidth={2.6} aria-hidden />
      Back to {stayWord(stay)}
    </button>
  );
}
