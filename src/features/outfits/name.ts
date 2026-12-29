import { byTime, type Timed } from "@/features/itinerary/days";
import type {
  Activity,
  Outfit,
  OutfitRow,
  PackingItem,
} from "@/lib/database.types";
import { isWornIn, type Mark, shownChoice } from "./choices";
import { type Slot, slotFor } from "./garments";
import { whenLabel } from "./when";

type Plan = Pick<Activity, "id" | "title" | "day"> & Timed;
type Piece = Pick<PackingItem, "id" | "name" | "category" | "slot">;

/** What someone would say first when asked what they are wearing. */
const SAID_FIRST: Slot[] = ["dress", "top", "bottom", "layer", "shoes"];

/** The two pieces that say most about an outfit, or null without any. */
function mainPieces(pieces: Piece[]): string | null {
  const said = SAID_FIRST.flatMap((slot) =>
    pieces.filter((piece) => slotFor(piece) === slot),
  );
  const main = (said.length > 0 ? said : pieces).slice(0, 2);
  return main.map((piece) => piece.name).join(", ") || null;
}

const inOrder = (a: Plan, b: Plan) =>
  a.day.localeCompare(b.day) || byTime(a, b);

/**
 * Gives every outfit something to be called. A name someone typed always
 * wins. Without one it is the plan it is worn for first, then its main
 * pieces, then its day. When one person has two that would read the same,
 * the later one gets a number.
 */
export function nameOutfits(
  rows: OutfitRow[],
  links: {
    items: { outfit_id: string; packing_item_id: string; choices: Mark }[];
    activities: { outfit_id: string; activity_id: string }[];
  },
  plans: Plan[],
  pieces: Piece[],
): Outfit[] {
  const planById = new Map(plans.map((plan) => [plan.id, plan]));
  const pieceById = new Map(pieces.map((piece) => [piece.id, piece]));
  const taken = new Set(
    rows.map((row) => `${row.person_id} ${row.name?.toLowerCase()}`),
  );

  return rows.map((row) => {
    if (row.name) {
      return { ...row, name: row.name, own_name: row.name, look: null };
    }
    const look = mainPieces(
      links.items
        .filter(
          (link) =>
            link.outfit_id === row.id &&
            isWornIn(link.choices, shownChoice(row)),
        )
        .flatMap((link) => pieceById.get(link.packing_item_id) ?? []),
    );
    const [plan] = links.activities
      .filter((link) => link.outfit_id === row.id)
      .flatMap((link) => planById.get(link.activity_id) ?? [])
      .sort(inOrder);
    const called = plan?.title ?? look ?? whenLabel(row) ?? "New outfit";

    let name = called;
    const key = () => `${row.person_id} ${name.toLowerCase()}`;
    for (let n = 2; taken.has(key()); n++) name = `${called} ${n}`;
    taken.add(key());
    return { ...row, name, own_name: null, look };
  });
}

/**
 * What to call an outfit right beside the plan it is for, where being called
 * by that same plan would only say it twice.
 */
export function nameBesidePlan(
  outfit: Pick<Outfit, "own_name" | "look">,
): string {
  return outfit.own_name ?? outfit.look ?? "Outfit";
}
