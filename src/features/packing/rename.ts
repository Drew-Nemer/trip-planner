import { readChanges } from "@/features/outfits/croquis/details";
import { calledNow, partSaid } from "@/features/outfits/croquis/restyle";
import { renamedPiece, slotFor } from "@/features/outfits/garments";
import type { PackingItem } from "@/lib/database.types";
import { guessCategory } from "./categories";
import { whatItIs, withFacts } from "./details";
import type { NewName } from "./kept-names";
import { objectNamed } from "./room/objects";

type Called = Pick<PackingItem, "name" | "category" | "slot" | "look">;

/**
 * A thing under the name someone typed for it. "The fluffy one" goes on being
 * the coat it was: its picture, its heading and where it is worn stay. A name
 * that says it is something else, such as "Black dress", is read anew.
 */
export function renamed(item: Called, typed: string): Partial<Called> {
  const part = slotFor(item);
  const was = whatItIs(item);
  const now = calledNow({ ...item, slot: part }, typed);
  const { name, slot } = renamedPiece(item, now.name);
  // A sweater that is a phone charger from now on isn't worn at all.
  const isObject = objectNamed(name) !== undefined;
  const look = isObject && !objectNamed(was) ? null : readChanges(now.look);
  const said = partSaid(name);
  const isElsewhere = isObject || (said !== null && said !== part);
  // What was picked by hand stays, and so does the kind of a thing whose own
  // name says nothing of it.
  const byName = slotFor({ name: was, category: item.category });
  const isPicked = Boolean(item.slot) && item.slot !== byName;
  const isRead =
    whatItIs({ name, look }) === name && item.category === guessCategory(was);
  const category = isRead ? guessCategory(name) : item.category;
  return {
    name,
    look,
    slot: isPicked ? item.slot : isElsewhere ? null : slot,
    ...(category !== item.category && { category }),
  };
}

/**
 * All that changes about a thing with its name. As something else, such as a
 * hair dryer that was a phone charger, it keeps the facts that still fit.
 */
export function underName(
  item: Called & Pick<PackingItem, "details">,
  typed: string,
): Partial<PackingItem> {
  const called = renamed(item, typed);
  const { category } = called;
  return category
    ? { ...called, details: withFacts(item, category, {}) }
    : called;
}

/** Things as they were called on this phone, over what the page calls them. */
export function withNames(
  items: PackingItem[],
  names: NewName[],
): PackingItem[] {
  if (names.length === 0) return items;
  const byItem = new Map(names.map((named) => [named.itemId, named]));
  return items.map((item) => {
    const named = byItem.get(item.id);
    return named?.from.includes(item.name)
      ? { ...item, ...underName(item, named.name) }
      : item;
  });
}
