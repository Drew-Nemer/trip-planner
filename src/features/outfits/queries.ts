import "server-only";
import { cache } from "react";
import { byTime } from "@/features/itinerary/days";
import type {
  Activity,
  Outfit,
  OutfitRow,
  PackingItem,
} from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";
import { isWornIn, type Mark, shownChoice } from "./choices";
import { nameOutfits } from "./name";

export type OutfitLinks = {
  outfits: Outfit[];
  /**
   * Which packing items are in which outfit, one row each however many of its
   * choices wear it. `choices` says which do: see `choices.ts`.
   */
  items: { outfit_id: string; packing_item_id: string; choices: Mark }[];
  /** Which plans each outfit is worn for. */
  activities: { outfit_id: string; activity_id: string }[];
};

/** An outfit as the database hands it over, with what hangs on it. */
type WithLinks = OutfitRow & {
  outfit_items: (OutfitLinks["items"][number] & {
    packing_items: Pick<
      PackingItem,
      "id" | "name" | "category" | "slot" | "created_at"
    >;
  })[];
  outfit_activities: (OutfitLinks["activities"][number] & {
    activities: Pick<
      Activity,
      "id" | "title" | "day" | "start_time" | "place_at" | "created_at"
    >;
  })[];
};

/**
 * A trip's outfits with their links, shared by the plan, packing and outfit
 * pages. Nearly every page waits for this, so it is one question to the
 * database. The plans and pieces are there for an outfit without a name,
 * which is called after them.
 */
export const getOutfitLinks = cache(
  async (spaceKey: string, tripId: string): Promise<OutfitLinks> => {
    const rows = unwrap(
      await db(spaceKey)
        .from("outfits")
        .select(
          `*,
          outfit_items(outfit_id, packing_item_id, choices,
            packing_items(id, name, category, slot, created_at)),
          outfit_activities(outfit_id, activity_id,
            activities(id, title, day, start_time, place_at, created_at))`,
        )
        .eq("trip_id", tripId)
        .order("created_at")
        .overrideTypes<WithLinks[], { merge: false }>(),
    );
    const outfits = rows.map(
      ({ outfit_items, outfit_activities, ...outfit }) => outfit,
    );
    // The same order as on the packing list, whatever was changed last.
    const worn = rows
      .flatMap((row) => row.outfit_items)
      .sort(
        ({ packing_items: a }, { packing_items: b }) =>
          a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id),
      );
    const wornFor = rows.flatMap((row) => row.outfit_activities);
    const links = {
      items: worn.map(({ packing_items, ...link }) => link),
      activities: wornFor.map(({ activities, ...link }) => link),
    };
    const plans = wornFor.map(({ activities }) => activities);
    const pieces = worn.map(({ packing_items }) => packing_items);
    return { outfits: nameOutfits(outfits, links, plans, pieces), ...links };
  },
);

export type OutfitView = Outfit & {
  /** Everything in it, for packing: the pieces of all its choices, once each. */
  pieces: PackingItem[];
  /**
   * What one figure wears: the pieces of each choice, A first. An ordinary
   * outfit has one. Draw `shownPieces`, never `pieces`, or two coats go on.
   */
  looks: PackingItem[][];
  plans: Activity[];
};

/**
 * What to draw where there is room for one figure: the pieces of the choice
 * picked for the day, else those of A.
 */
export function shownPieces(outfit: OutfitView): PackingItem[] {
  return outfit.looks[shownChoice(outfit) - 1];
}

/** Joins the links to the rows they point at. */
export function buildOutfitViews(
  links: OutfitLinks,
  packingItems: PackingItem[],
  activities: Activity[],
): OutfitView[] {
  const itemsById = new Map(packingItems.map((item) => [item.id, item]));
  const activitiesById = new Map(activities.map((a) => [a.id, a]));
  return links.outfits.map((outfit) => {
    const worn = links.items
      .filter((link) => link.outfit_id === outfit.id)
      .flatMap(({ packing_item_id, choices }) => {
        const piece = itemsById.get(packing_item_id);
        return piece ? [{ piece, choices }] : [];
      });
    return {
      ...outfit,
      pieces: worn.map(({ piece }) => piece),
      looks: Array.from({ length: outfit.choice_count }, (_, index) =>
        worn
          .filter(({ choices }) => isWornIn(choices, index + 1))
          .map(({ piece }) => piece),
      ),
      plans: links.activities
        .filter((link) => link.outfit_id === outfit.id)
        .flatMap((link) => activitiesById.get(link.activity_id) ?? [])
        .sort((a, b) => a.day.localeCompare(b.day) || byTime(a, b)),
    };
  });
}
