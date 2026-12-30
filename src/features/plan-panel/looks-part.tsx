"use client";

import { Check, Plus } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { saved } from "@/components/save-failed";
import { setOutfitWorn } from "@/features/outfits/actions";
import { GhostFigure } from "@/features/outfits/ghost-figure";
import { OutfitFigure } from "@/features/outfits/outfit-figure";
import { ToLook } from "@/features/outfits/to-look";
import { figureOf } from "@/features/spaces/avatar";
import type { Activity } from "@/lib/database.types";
import { lookName } from "./look-name";
import type { TripFacts } from "./types";

const TILE =
  "press relative flex h-[172px] w-full cursor-pointer flex-col items-center justify-end gap-1.5 rounded-2xl px-1.5 pb-2 text-[13px] leading-4 font-bold";

/** Every look of the trip, standing side by side: tap one to wear it. */
export function LooksPart({
  activity,
  worn,
  trip,
}: {
  activity: Activity;
  /** Ids of the looks worn for it. */
  worn: string[];
  trip: TripFacts;
}) {
  const [wearing, wear] = useOptimistic(
    worn,
    (now, { id, on }: { id: string; on: boolean }) =>
      on ? [...now, id] : now.filter((one) => one !== id),
  );
  const [, startTransition] = useTransition();
  // Those of whoever wears the first one stand together.
  const order = trip.people.map(({ id }) => id);
  const looks = [...trip.looks].sort(
    (a, b) =>
      order.indexOf(a.outfit.person_id ?? "") -
      order.indexOf(b.outfit.person_id ?? ""),
  );
  return (
    <ul aria-label="Outfits" className="grid grid-cols-3 gap-2">
      <li>
        <ToLook
          plan={activity}
          worn={[]}
          isNew
          replace
          label="A new outfit"
          className={`${TILE} border-[1.5px] border-dashed border-[#302c7c]/60 text-[#302c7c]`}
        >
          <Plus className="mb-9 size-7" strokeWidth={2.2} aria-hidden />
          New outfit
        </ToLook>
      </li>
      {looks.map(({ outfit, pieces }) => {
        const on = wearing.includes(outfit.id);
        const wearer = trip.people.find(({ id }) => id === outfit.person_id);
        return (
          <li key={outfit.id}>
            <button
              type="button"
              aria-pressed={on}
              className={`${TILE} ${on ? "bg-[#0f766e]/12 ring-[2.5px] ring-[#0f766e]" : "bg-[#302c7c]/6 hover:bg-[#302c7c]/12"}`}
              onClick={() =>
                startTransition(async () => {
                  wear({ id: outfit.id, on: !on });
                  await saved(() =>
                    setOutfitWorn(trip.spaceKey, outfit.id, activity.id, !on),
                  );
                })
              }
            >
              {on && (
                <span className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-lg bg-[#0f766e] text-white">
                  <Check className="size-4" strokeWidth={3} aria-hidden />
                </span>
              )}
              <span className="h-[118px]">
                {pieces.length > 0 ? (
                  <OutfitFigure
                    pieces={pieces}
                    label=""
                    styling={outfit.styling}
                    figure={wearer && figureOf(wearer.avatar)}
                  />
                ) : (
                  <GhostFigure className="h-full text-[#302c7c]/50" />
                )}
              </span>
              <span className="as-typed line-clamp-2 w-full text-center break-words">
                {lookName(outfit, activity)}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
