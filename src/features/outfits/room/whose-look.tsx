"use client";

import { useOptimistic, useTransition } from "react";
import { frost } from "@/components/kit/day";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { undone } from "@/components/undone";
import { Face } from "@/features/spaces/face";
import type { Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { giveLook } from "../about-actions";

/**
 * For a look that is nobody's yet, where more than one person could wear it:
 * their faces, on the stage while it is empty and in the look's own panel. A tap makes it that person's, and from then on
 * the closet holds only what they can wear.
 */
export function WhoseLook({
  spaceKey,
  outfitId,
  people,
  inPanel = false,
}: {
  spaceKey: string;
  outfitId: string;
  people: Pick<Person, "id" | "name" | "avatar">[];
  /** Side by side, for a panel. On the stage they stand in a narrow column. */
  inPanel?: boolean;
}) {
  const [chosen, choose] = useOptimistic<string | null>(null);
  const [, startTransition] = useTransition();
  const give = (person: { id: string; name: string }) =>
    startTransition(async () => {
      choose(person.id);
      const isGiven = await saved(() =>
        giveLook(spaceKey, outfitId, person.id),
      );
      if (!isGiven) return;
      toast(`This outfit is for ${person.name}`, {
        action: {
          label: "Undo",
          onClick: () => undone(() => giveLook(spaceKey, outfitId, null)),
        },
      });
    });

  return (
    <fieldset
      className={
        inPanel
          ? "mt-3 flex flex-wrap items-center gap-x-2 text-center"
          : `${frost("button")} w-18 rounded-2xl px-1 pt-2 pb-1.5 text-center`
      }
    >
      <legend className="sr-only">Whose outfit is it?</legend>
      <span
        aria-hidden
        className={
          inPanel
            ? "w-full pl-1.5 text-left text-sm font-extrabold"
            : "block text-xs leading-tight font-bold"
        }
      >
        Who for?
      </span>
      {people.map((person) => (
        <button
          key={person.id}
          type="button"
          aria-label={`For ${person.name}`}
          aria-pressed={chosen === person.id}
          disabled={chosen !== null}
          className={cn(
            "press group mt-1 flex cursor-pointer flex-col items-center gap-0.5 rounded-xl pt-1 pb-0.5",
            inPanel ? "w-18" : "w-full",
          )}
          onClick={() => give(person)}
        >
          <Face
            person={person}
            className="size-11 ring-foreground ring-offset-2 group-aria-pressed:ring-2"
          />
          <span className="as-typed w-full truncate text-xs font-semibold">
            {person.name}
          </span>
        </button>
      ))}
    </fieldset>
  );
}
