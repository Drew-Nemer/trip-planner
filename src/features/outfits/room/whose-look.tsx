"use client";

import { useOptimistic, useTransition } from "react";
import { frost } from "@/components/kit/day";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { Face } from "@/features/spaces/who-picker";
import type { Person } from "@/lib/database.types";
import { giveLook } from "../about-actions";

/**
 * On the stage of a look that is nobody's yet, where more than one person
 * could wear it: their faces. A tap makes it that person's, and from then on
 * the closet holds only what they can wear.
 */
export function WhoseLook({
  spaceKey,
  outfitId,
  people,
}: {
  spaceKey: string;
  outfitId: string;
  people: Pick<Person, "id" | "name" | "avatar">[];
}) {
  const [chosen, choose] = useOptimistic<string | null>(null);
  const [, startTransition] = useTransition();
  const give = (person: { id: string; name: string }) =>
    startTransition(async () => {
      choose(person.id);
      await saved(() => giveLook(spaceKey, outfitId, person.id));
      toast(`This look is for ${person.name}`, {
        action: {
          label: "Undo",
          onClick: () => saved(() => giveLook(spaceKey, outfitId, null)),
        },
      });
    });

  return (
    <fieldset
      className={`${frost("button")} w-18 rounded-2xl px-1 pt-2 pb-1.5 text-center`}
    >
      <legend className="sr-only">Whose look is it?</legend>
      <span aria-hidden className="block text-xs leading-tight font-bold">
        Who for?
      </span>
      {people.map((person) => (
        <button
          key={person.id}
          type="button"
          aria-label={`For ${person.name}`}
          aria-pressed={chosen === person.id}
          disabled={chosen !== null}
          className="press group mt-1 flex w-full cursor-pointer flex-col items-center gap-0.5 rounded-xl pt-1 pb-0.5"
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
