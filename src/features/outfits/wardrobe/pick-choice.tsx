"use client";

import { useOptimistic, useTransition } from "react";
import { saved } from "@/components/save-failed";
import { pickChoice } from "../actions";
import { CHOICE_LETTERS } from "../choices";

/**
 * Says which of a look's choices she wears. All of them stay packed, so
 * changing her mind costs one tap, on the day too.
 */
export function PickChoice({
  spaceKey,
  outfitId,
  chosen,
  choices,
}: {
  spaceKey: string;
  outfitId: string;
  /** The one that counts now, from 1. */
  chosen: number;
  /** What sets each apart, A first. */
  choices: string[];
}) {
  const [now, pick] = useOptimistic(chosen);
  const [, startTransition] = useTransition();
  return (
    <fieldset>
      <legend className="field-label">Which one to wear</legend>
      <div className="grid gap-2">
        {choices.map((differs, at) => (
          <label
            key={CHOICE_LETTERS[at]}
            className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border border-line bg-card px-3 py-2 text-sm has-checked:border-foreground has-checked:ring-1 has-checked:ring-foreground has-focus-visible:outline-3 has-focus-visible:outline-ring"
          >
            <input
              type="radio"
              name={`choice-${outfitId}`}
              className="peer sr-only"
              checked={now === at + 1}
              onChange={() =>
                startTransition(async () => {
                  pick(at + 1);
                  await saved(() => pickChoice(spaceKey, outfitId, at + 1));
                })
              }
            />
            <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-line font-extrabold peer-checked:border-foreground peer-checked:bg-foreground peer-checked:text-background">
              {CHOICE_LETTERS[at]}
            </span>
            <span className="as-typed min-w-0">{differs || "As it is"}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
