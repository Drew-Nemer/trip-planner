import "server-only";
import type { ReactNode } from "react";
import type { Activity, Person } from "@/lib/database.types";
import { slotFor } from "../garments";
import { type OutfitView, shownPieces } from "../queries";
import { LooksHere } from "./looks-here";

/**
 * `LooksHere` for a page that has read the wardrobe: the shelves and the
 * carousel, where a plan with nothing chosen offers the looks beside it.
 */
export function LooksOf({
  outfits,
  people,
  activities,
  children,
}: {
  outfits: OutfitView[];
  people: Person[];
  activities: Activity[];
  children: ReactNode;
}) {
  return (
    <LooksHere
      looks={outfits.map((view) => {
        const { pieces: _all, looks: _each, plans: _for, ...outfit } = view;
        return {
          outfit,
          pieces: shownPieces(view).map((item) => ({
            id: item.id,
            name: item.name,
            slot: slotFor(item),
            look: item.look,
            packed: item.packed,
            packed_at: item.packed_at,
          })),
        };
      })}
      people={people}
      plans={activities.map(
        ({ id, title, goers, day, start_time, location }) => ({
          id,
          title,
          goers,
          day,
          start_time,
          location,
        }),
      )}
    >
      {children}
    </LooksHere>
  );
}
