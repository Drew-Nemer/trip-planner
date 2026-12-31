import { byTime } from "@/features/itinerary/days";
import { wantsOutfit } from "@/features/itinerary/kinds";
import { isToPack } from "@/features/packing/leg";
import { WORN } from "@/features/packing/wearing";
import { goesTo, saidGoers } from "@/features/who-goes/who-goes";
import type {
  Activity,
  Outfit,
  PackingItem,
  Person,
} from "@/lib/database.types";
import { lookWith } from "./croquis/details";
import { plainFor } from "./croquis/dressed";
import { slotFor } from "./garments";
import type { OutfitView } from "./queries";

/** What is left to pack for an outfit, in a word and a colour. */
export function packingState(outfit: Pick<OutfitView, "pieces">): {
  left: number;
  text: string;
  tone: string;
} {
  const left = outfit.pieces.filter(isToPack).length;
  if (outfit.pieces.length === 0) {
    return { left, text: "No pieces yet", tone: "text-muted-foreground" };
  }
  const isWorn = outfit.pieces.some(({ wearing }) => wearing);
  return left === 0
    ? { left, text: isWorn ? WORN : "Packed", tone: "text-success" }
    : { left, text: `${left} to pack`, tone: "text-hot" };
}

type LookPiece = Pick<PackingItem, "name" | "category" | "packed"> &
  Partial<Pick<PackingItem, "slot" | "look">>;

export const allPacked = (pieces: readonly { packed: boolean }[]): boolean =>
  pieces.length > 0 && pieces.every((piece) => piece.packed);

/** She is dressed from her shoulders to her shoes. */
function isWhole(pieces: readonly LookPiece[]): boolean {
  const slots = pieces.map(slotFor);
  const drawn = pieces.flatMap(
    (piece, at) => lookWith(piece.name, slots[at], piece.look) ?? [],
  );
  return slots.includes("shoes") && plainFor(drawn).length === 0;
}

/**
 * Whether a look is held as it is: she closed the lock, or it is whole and
 * every piece of every choice is packed. Nothing goes on or comes off until
 * it is opened. One she has only begun, with a coat that is in the bag for
 * another day, stays open.
 */
export const isLocked = ({
  locked,
  pieces,
}: {
  locked: boolean;
  pieces: readonly LookPiece[];
}): boolean => locked || (allPacked(pieces) && isWhole(pieces));

/**
 * A look that a plus on a day started and that was left as it was: nothing on,
 * no name, no plan and nothing written about it. It says nothing yet, so it
 * hangs nowhere, and the next plus at that part of that day takes it up again
 * (see `start-look.ts`).
 */
export const isOnlyStarted = (outfit: OutfitView): boolean =>
  outfit.pieces.length === 0 &&
  outfit.plans.length === 0 &&
  outfit.day !== null &&
  outfit.day_place !== null &&
  !outfit.own_name &&
  !outfit.styling &&
  !outfit.inspo &&
  !outfit.notes &&
  !outfit.locked &&
  !(outfit.choice_count > 1);

/**
 * The plans someone has nothing to wear for yet, in trip order. An outfit
 * that belongs to nobody in particular dresses everyone. Maybes, skipped
 * plans, kinds that never need an outfit and plans someone doesn't go to are
 * not counted as missing one.
 */
export function undressedPlans(
  activities: Activity[],
  outfits: OutfitView[],
  /** Whose: null when the household has not added any people. */
  person: Person | null,
  people: Person[],
): Activity[] {
  const known = new Set(people.map(({ id }) => id));
  const dresses = (outfit: Outfit) =>
    person === null ||
    outfit.person_id === person.id ||
    outfit.person_id === null ||
    !known.has(outfit.person_id);
  const covered = new Set(
    outfits
      .filter(dresses)
      .flatMap((outfit) => outfit.plans.map((plan) => plan.id)),
  );
  const goersOf = saidGoers(people);
  return activities
    .filter(
      (plan) =>
        plan.status !== "skipped" &&
        plan.status !== "idea" &&
        wantsOutfit(plan) &&
        (!person || goesTo(goersOf(plan), person.id)) &&
        !covered.has(plan.id),
    )
    .sort((a, b) => a.day.localeCompare(b.day) || byTime(a, b));
}
