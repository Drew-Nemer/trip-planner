import { readChanges } from "@/features/outfits/croquis/details";
import { calledNow, partSaid } from "@/features/outfits/croquis/restyle";
import { renamedPiece, slotFor } from "@/features/outfits/garments";
import type { PackingItem } from "@/lib/database.types";
import { guessCategory } from "./categories";
import { whatItIs } from "./details";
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
