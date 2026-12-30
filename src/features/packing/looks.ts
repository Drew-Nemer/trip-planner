import {
  isWornIn,
  type Mark,
  pieceIsFor,
  shownChoice,
} from "@/features/outfits/choices";
import { minutesOf, placeInDay } from "@/features/outfits/place";
import type { Activity, Outfit, PackingItem } from "@/lib/database.types";
import { formatWeekday } from "@/lib/dates";

type Worn = { outfit_id: string; packing_item_id: string; choices: Mark };

/**
 * What a thing is for, a name per look that needs it: "Dinner", or "Dinner C"
 * when only that choice of the look wears it.
 */
export function looksWearing(
  itemId: string,
  links: { outfits: Pick<Outfit, "id" | "name">[]; items: Worn[] },
): { id: string; name: string }[] {
  return links.items
    .filter((link) => link.packing_item_id === itemId)
    .flatMap(({ outfit_id, choices }) => {
      const look = links.outfits.find(({ id }) => id === outfit_id);
      return look ? { id: look.id, name: pieceIsFor(look.name, choices) } : [];
    });
}

/**
 * What is on the list for another reason than that a look wears it. Clothes
 * picked for a dinner are not a packing list yet: toothbrush, underwear and
 * charger are still to come.
 */
export function besidesLooks<Item extends Pick<PackingItem, "id">>(
  items: Item[],
  links: { items: Pick<Worn, "packing_item_id">[] },
): Item[] {
  const worn = new Set(links.items.map((link) => link.packing_item_id));
  return items.filter(({ id }) => !worn.has(id));
}

/**
 * The looks in the order they are first worn, and the day of each that has
 * one: "Thu", or "Thu 7" on a trip that has two Thursdays.
 */
export function inTripOrder<
  Look extends Pick<Outfit, "id" | "day" | "day_place" | "time_of_day">,
>(
  outfits: Look[],
  worn: { outfit_id: string; activity_id: string }[],
  plans: Pick<Activity, "id" | "day" | "start_time" | "status">[],
  days: number,
): { outfits: Look[]; days: Record<string, string> } {
  const placed = outfits.map((outfit) => {
    const [first] = worn
      .filter((link) => link.outfit_id === outfit.id)
      .flatMap(
        ({ activity_id }) => plans.find(({ id }) => id === activity_id) ?? [],
      )
      .filter((plan) => plan.status !== "skipped")
      .sort(
        (a, b) =>
          a.day.localeCompare(b.day) ||
          minutesOf(a.start_time ?? "24:00") -
            minutesOf(b.start_time ?? "24:00"),
      );
    const day = first?.day ?? outfit.day;
    return { outfit, day, place: placeInDay(outfit, first) };
  });
  const dayName = (day: string) =>
    formatWeekday(day).slice(0, 3) +
    (days > 7 ? ` ${Number(day.slice(8))}` : "");
  return {
    outfits: placed
      .sort(
        (a, b) =>
          (a.day ?? "9999").localeCompare(b.day ?? "9999") || a.place - b.place,
      )
      .map(({ outfit }) => outfit),
    days: Object.fromEntries(
      placed.flatMap(({ outfit, day }) =>
        day ? [[outfit.id, dayName(day)]] : [],
      ),
    ),
  };
}

/**
 * What one figure wears. A look with choices has a coat for each of them, so
 * it is the pieces of the choice picked for the day, or else of A.
 */
export function dressedIn(
  outfit: Pick<Outfit, "id" | "chosen_choice" | "choice_count">,
  items: PackingItem[],
  links: { items: Worn[] },
): PackingItem[] {
  const choice = shownChoice(outfit);
  return links.items
    .filter(
      (link) => link.outfit_id === outfit.id && isWornIn(link.choices, choice),
    )
    .flatMap(
      (link) => items.find((item) => item.id === link.packing_item_id) ?? [],
    );
}

/** A look with at least one piece in a bag, and how much of it is packed. */
export type LookInBag = {
  id: string;
  name: string;
  /** Its pieces that are in this bag, or meant for it. */
  here: string[];
  /**
   * Its pieces still to pack, in whichever bag they go. A look is only
   * complete once all of it is packed, so half of it being in another bag
   * that is not packed yet still counts.
   */
  missing: string[];
};

/**
 * Which looks a bag holds and what is missing from each, in the order they are
 * given. `bagId` null is the things that are in no bag yet. `items`
 * is the whole trip, `packed` being the tick for the way being packed for.
 */
export function looksInBag(
  bagIds: ReadonlySet<string | null>,
  items: Pick<PackingItem, "id" | "bag_id" | "packed">[],
  links: {
    outfits: { id: string; name: string }[];
    items: { outfit_id: string; packing_item_id: string }[];
  },
): LookInBag[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  return links.outfits
    .map(({ id, name }) => {
      const pieces = links.items
        .filter((link) => link.outfit_id === id)
        .flatMap((link) => byId.get(link.packing_item_id) ?? []);
      return {
        id,
        name,
        here: pieces.filter((p) => bagIds.has(p.bag_id)).map((p) => p.id),
        missing: pieces.filter((p) => !p.packed).map((p) => p.id),
      };
    })
    .filter((look) => look.here.length > 0);
}

/**
 * Whether every piece of a look is packed for the way there, those of all its
 * choices included. It goes by the saved tick, never by `forLeg`, so packing
 * to go home changes nothing. A look with nothing in it is not packed.
 */
export function everyPiecePacked(
  outfitId: string,
  items: Pick<PackingItem, "id" | "packed">[],
  links: { items: { outfit_id: string; packing_item_id: string }[] },
): boolean {
  const pieces = links.items
    .filter((link) => link.outfit_id === outfitId)
    .flatMap(
      (link) => items.find((item) => item.id === link.packing_item_id) ?? [],
    );
  return pieces.length > 0 && pieces.every((piece) => piece.packed);
}
