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
      aria-label={`Add the way back to ${stayWord(stay)}`}
      className="press flex min-h-11 shrink-0 cursor-pointer items-center"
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
      <span className="flex h-8 items-center gap-0.5 rounded-[0.625rem] border-[1.5px] border-dashed border-[#302c7c]/55 px-2 text-[0.8125rem] font-bold text-[#302c7c]">
        <Plus className="size-3.5" strokeWidth={2.6} aria-hidden />
        Way back
      </span>
    </button>
  );
}
