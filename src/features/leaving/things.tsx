import { slotFor } from "@/features/outfits/garments";
import { artFor, type ThingArt } from "@/features/packing/room/thing-art";
import type { CheckedThing } from "./check";
import { type Laid, layRoom, MOST } from "./lay";
import type { Place } from "./places";

const HANGS = new Set(["dress", "top", "bottom", "layer"]);

export type DrawnThing = { thing: CheckedThing; box: Laid; art: ThingArt };

/**
 * The first few things of a room, each with its picture and where it lies.
 * One of each before a second of the same, and what is drawn before what is
 * only an icon, so a room looks like the things in it.
 */
export function layThings(place: Place, things: CheckedThing[]): DrawnThing[] {
  const seen = new Set<string>();
  const drawn = things.map((thing, order) => {
    const name = thing.item.name.toLowerCase();
    const again = seen.has(name);
    seen.add(name);
    const art = artFor(thing.item);
    return { thing, art, rank: (again ? 2 : 0) + (art.isIcon ? 1 : 0), order };
  });
  const first = drawn
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    // More than fit, since what goes on the rail and on the floor differs.
    .slice(0, place === "closet" ? MOST * 2 : MOST);
  const boxes = layRoom(
    place,
    first.map(({ thing: { item }, art }) => ({
      id: item.id,
      name: item.name,
      w: art.w,
      h: art.h,
      hangs: item.category === "clothing" && HANGS.has(slotFor(item)),
    })),
  );
  return boxes.flatMap((box) => {
    const found = first.find(({ thing }) => thing.item.id === box.id);
    return found ? [{ thing: found.thing, art: found.art, box }] : [];
  });
}

/** What each thing is called; with its owner's name where two share one. */
export function namesOf(
  things: CheckedThing[],
  people: { id: string; name: string }[],
): Map<string, string> {
  const count = new Map<string, number>();
  for (const { item } of things) {
    const name = item.name.toLowerCase();
    count.set(name, (count.get(name) ?? 0) + 1);
  }
  return new Map(
    things.map(({ item }) => {
      const owner = people.find(({ id }) => id === item.person_id)?.name;
      const twice = (count.get(item.name.toLowerCase()) ?? 0) > 1;
      return [item.id, twice && owner ? `${owner}’s ${item.name}` : item.name];
    }),
  );
}
