"use client";

import { type ReactNode, useTransition } from "react";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { setOutfitWorn } from "../actions";
import { wearInstead } from "../start-look";

/** One of her looks: a tap wears it for the plan, and Undo takes it off. */
export function WearThis({
  spaceKey,
  tripId,
  started,
  outfit,
  plans,
  children,
}: {
  spaceKey: string;
  tripId: string;
  /** The look that was started for the plan, and goes. */
  started: string;
  outfit: { id: string; name: string };
  plans: { id: string; title: string }[];
  children: ReactNode;
}) {
  const [pending, startTransition] = useTransition();
  const ids = plans.map(({ id }) => id);
  const notWorn = async () => {
    for (const id of ids) await setOutfitWorn(spaceKey, outfit.id, id, false);
  };
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`Wear ${outfit.name}`}
      className="press flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-2xl border border-line bg-white/60 px-1.5 pt-2 pb-2.5 text-center hover:border-foreground disabled:opacity-60"
      onClick={() =>
        startTransition(async () => {
          try {
            await saved(() =>
              wearInstead(spaceKey, tripId, started, outfit.id, ids),
            );
          } catch (moving) {
            // It worked, and is on its way to the stage with that look.
            toast(`${outfit.name} is for ${plans[0].title} too`, {
              action: { label: "Undo", onClick: () => saved(notWorn) },
            });
            throw moving;
          }
        })
      }
    >
      {children}
    </button>
  );
}
