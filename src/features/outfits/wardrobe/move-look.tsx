"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useTransition } from "react";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { undone } from "@/components/undone";
import { placeOutfit } from "../actions";

type Step = { place: number; past: string } | null;

/**
 * Moves a look that has no plan one step earlier or later in its day. The
 * notice says where it went and takes it back.
 */
export function MoveLook({
  spaceKey,
  outfitId,
  name,
  day,
  place,
  earlier,
  later,
}: {
  spaceKey: string;
  outfitId: string;
  name: string;
  day: string;
  /** Where it is now, for Undo. */
  place: number;
  earlier: Step;
  later: Step;
}) {
  const [pending, startTransition] = useTransition();
  const move = (to: Step, words: string) => {
    if (!to) return;
    startTransition(async () => {
      if (!(await saved(() => placeOutfit(spaceKey, outfitId, day, to.place))))
        return;
      toast(`${name} is now ${words} ${to.past}`, {
        action: {
          label: "Undo",
          onClick: () =>
            undone(() => placeOutfit(spaceKey, outfitId, day, place)),
        },
      });
    });
  };
  if (!earlier && !later) return null;
  return (
    <fieldset disabled={pending} className="flex flex-wrap gap-2">
      <legend className="field-label">Its place in the day</legend>
      {earlier && (
        <button
          type="button"
          className="chip as-typed min-h-11 cursor-pointer"
          onClick={() => move(earlier, "before")}
        >
          <ArrowLeft className="size-4 shrink-0" aria-hidden />
          Before {earlier.past}
        </button>
      )}
      {later && (
        <button
          type="button"
          className="chip as-typed min-h-11 cursor-pointer"
          onClick={() => move(later, "after")}
        >
          After {later.past}
          <ArrowRight className="size-4 shrink-0" aria-hidden />
        </button>
      )}
    </fieldset>
  );
}
