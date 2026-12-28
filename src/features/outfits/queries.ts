import "server-only";
import { cache } from "react";
import type { Activity, Outfit, PackingItem } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";
import { nameOutfits } from "./name";

export type OutfitLinks = {
  outfits: Outfit[];
  /** Which packing items are in which outfit. */
  items: { outfit_id: string; packing_item_id: string }[];
  /** Which plans each outfit is worn for. */
  activities: { outfit_id: string; activity_id: string }[];
};

/** A trip's outfits with their links, shared by the plan, packing and outfit pages. */
export const getOutfitLinks = cache(
  async (spaceKey: string, tripId: string): Promise<OutfitLinks> => {
    const client = db(spaceKey);
    const rows = unwrap(
      await client
        .from("outfits")
        .select("*")
        .eq("trip_id", tripId)
        .order("created_at"),
    );
    if (rows.length === 0) return { outfits: [], items: [], activities: [] };
    const ids = rows.map((outfit) => outfit.id);
    const [items, activities] = await Promise.all([
      client
        .from("outfit_items")
        .select("outfit_id, packing_item_id")
        .in("outfit_id", ids)
        .then(unwrap),
      client
        .from("outfit_activities")
        .select("outfit_id, activity_id")
        .in("outfit_id", ids)
        .then(unwrap),
    ]);
    const links = { items, activities };
    const nameless = new Set(
      rows.filter((outfit) => !outfit.name).map((outfit) => outfit.id),
    );
    if (nameless.size === 0) {
      return { outfits: nameOutfits(rows, links, [], []), ...links };
    }
    // Only an outfit without a name needs its plans and pieces to be called
    // something, so only those are looked up.
    const [plans, pieces] = await Promise.all([
      client
        .from("activities")
        .select("id, title, day, start_time")
        .in(
          "id",
          activities
            .filter((link) => nameless.has(link.outfit_id))
            .map((link) => link.activity_id),
        )
        .then(unwrap),
      client
        .from("packing_items")
        .select("id, name, category, slot")
        .in(
          "id",
          items
            .filter((link) => nameless.has(link.outfit_id))
            .map((link) => link.packing_item_id),
        )
        .then(unwrap),
    ]);
    return { outfits: nameOutfits(rows, links, plans, pieces), ...links };
  },
);

export type OutfitView = Outfit & {
  pieces: PackingItem[];
  plans: Activity[];
};

/** Joins the links to the rows they point at. */
export function buildOutfitViews(
  links: OutfitLinks,
  packingItems: PackingItem[],
  activities: Activity[],
): OutfitView[] {
  const itemsById = new Map(packingItems.map((item) => [item.id, item]));
  const activitiesById = new Map(activities.map((a) => [a.id, a]));
  return links.outfits.map((outfit) => ({
    ...outfit,
    pieces: links.items
      .filter((link) => link.outfit_id === outfit.id)
      .flatMap((link) => itemsById.get(link.packing_item_id) ?? []),
    plans: links.activities
      .filter((link) => link.outfit_id === outfit.id)
      .flatMap((link) => activitiesById.get(link.activity_id) ?? [])
      .sort(
        (a, b) =>
          a.day.localeCompare(b.day) ||
          (a.start_time ?? "").localeCompare(b.start_time ?? ""),
      ),
  }));
}
