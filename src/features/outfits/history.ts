import type { PackingItem } from "@/lib/database.types";
import { type Choices, MAX_CHOICES, wornInEach } from "./choices";
import { type Slot, slotFor } from "./garments";
import type { InBag } from "./look-bag";

/**
 * One thing that can be undone on the dressing screen: what one choice wore
 * before a piece went on or off, a piece as it was before it was changed, or
 * all the choices as they were before one was added, moved or taken away, or
 * the lock before it was closed or opened, or where pieces were before they
 * went into a bag or came out.
 */
export type Step =
  | {
      worn: string[];
      choice: number;
      /** What was typed and is new on the packing list. */
      made?: string[];
    }
  | { piece: PackingItem }
  | { look: Choices; shown: number }
  | { lock: Lock }
  | { bagged: InBag[] }
  /** Said in one sentence, so one Undo takes it all back. */
  | { all: Step[] };

/** Whether it was closed, by hand or not, and opened though all is packed. */
export type Lock = {
  closed: boolean;
  byHand: boolean;
  /** Null while she has done neither. */
  opened: boolean | null;
};

/** What undoing a step does. */
export type Reversal =
  | {
      off: PackingItem[];
      on: PackingItem[];
      choice: number;
      /** These go off the packing list too. */
      made?: string[];
    }
  | { piece: PackingItem }
  | { look: Choices; shown: number; label: string }
  | { lock: Lock }
  | { bagged: InBag[]; label: string }
  | { all: Reversal[] };

/**
 * Several taps in the Change sheet are one step: back to how it was. A lock
 * that is closed and opened again is as it was, so nothing is left to undo.
 */
export function remember(steps: Step[], step: Step): Step[] {
  const last = steps.at(-1);
  if (last && "lock" in last && "lock" in step) return steps.slice(0, -1);
  const same =
    last &&
    "piece" in last &&
    "piece" in step &&
    last.piece.id === step.piece.id;
  return same ? steps : [...steps, step];
}

const sameWorn = (one: readonly string[], other: readonly string[]) =>
  one.length === other.length && one.every((id) => other.includes(id));

function reverse(
  step: Step,
  closet: PackingItem[],
  now: Choices,
): Reversal | null {
  if ("piece" in step) {
    const piece = closet.find((each) => each.id === step.piece.id);
    const changed =
      piece &&
      (piece.name !== step.piece.name ||
        JSON.stringify(piece.look) !== JSON.stringify(step.piece.look));
    return changed ? { piece: step.piece } : null;
  }
  if ("all" in step) {
    const all = step.all.flatMap((each) => reverse(each, closet, now) ?? []);
    return all.length > 1 ? { all } : (all[0] ?? null);
  }
  if ("lock" in step) return step;
  if ("bagged" in step) return rebag(step.bagged, closet);
  const looks = wornInEach(now);
  if ("look" in step) {
    const before = wornInEach(step.look);
    const same =
      before.length === looks.length &&
      before.every((worn, at) => sameWorn(worn, looks[at]));
    if (same) return null;
    const more = before.length - looks.length;
    const label =
      more > 0
        ? "Undo, the choice comes back"
        : more < 0
          ? "Undo, back to before “Keep both”"
          : "Undo, back to the old order";
    return { ...step, label };
  }
  const worn = looks[step.choice - 1];
  if (!worn) return null;
  const off = closet.filter(
    ({ id }) => worn.includes(id) && !step.worn.includes(id),
  );
  const on = closet.filter(
    ({ id }) => step.worn.includes(id) && !worn.includes(id),
  );
  if (off.length + on.length === 0) return null;
  const { choice, made } = step;
  return { off, on, choice, ...(made?.length && { made }) };
}

/** Back where they were, for those that are somewhere else now. */
function rebag(before: InBag[], closet: PackingItem[]): Reversal | null {
  const moved = before.flatMap((was) => {
    const piece = closet.find((each) => each.id === was.id);
    return piece && (piece.packed !== was.packed || piece.bag_id !== was.bag_id)
      ? [{ was, piece }]
      : [];
  });
  if (moved.length === 0) return null;
  const what =
    moved.length > 2
      ? `${moved.length} pieces`
      : names(moved.map(({ piece }) => piece));
  const [{ was, piece }] = moved;
  return {
    bagged: moved.map((each) => each.was),
    label:
      was.packed === piece.packed
        ? `Undo, ${what} back to ${was.bag ?? "no bag"}`
        : `Undo, ${what} ${was.packed ? "back in" : "out of"} the bag`,
  };
}

/**
 * The last step that still makes a difference, what undoing it does, and the
 * steps left after it. Steps already undone another way are passed over.
 */
export function lastStep(
  steps: Step[],
  closet: PackingItem[],
  now: Choices,
): { reversal: Reversal; rest: Step[] } | null {
  for (let at = steps.length - 1; at >= 0; at--) {
    const reversal = reverse(steps[at], closet, now);
    if (reversal) return { reversal, rest: steps.slice(0, at) };
  }
  return null;
}

const names = (pieces: PackingItem[]) =>
  pieces.map((piece) => piece.name).join(" and ");

const UNDO = "Undo, ";

/** What the Undo button will do, in words. */
export function undoLabel(reversal: Reversal): string {
  if ("all" in reversal) {
    const each = reversal.all.map((one) => undoLabel(one).slice(UNDO.length));
    return `${UNDO}${each.join(", ")}`;
  }
  if ("piece" in reversal) return `Undo, back to ${reversal.piece.name}`;
  if ("look" in reversal || "bagged" in reversal) return reversal.label;
  if ("lock" in reversal)
    return `Undo, the lock ${reversal.lock.closed ? "closes" : "opens"} again`;
  const { off, on } = reversal;
  return `Undo, ${[
    on.length > 0 && `${names(on)} back on`,
    off.length > 0 && `${names(off)} off`,
  ]
    .filter(Boolean)
    .join(", ")}`;
}

/** A dress takes the place of a top and a skirt, so these are one part here. */
const partOf = (slot: Slot) =>
  slot === "dress" || slot === "top" || slot === "bottom" ? "body" : slot;

/**
 * What the last swap took off and put on, if both looks could be kept: "Keep
 * both". Trying on several coats in a row is one swap, from the coat she came
 * in with, and so is a dress that makes way for a top and then a skirt.
 * Nothing is offered when something only went on or only came off, when there
 * are three choices already, or when one of them is that look.
 */
export function lastSwap(
  steps: Step[],
  closet: PackingItem[],
  now: Choices,
  shown: number,
): { off: string[]; on: string[] } | null {
  if (now.count >= MAX_CHOICES) return null;
  const looks = wornInEach(now);
  const worn = looks[shown - 1];
  const partById = new Map(
    closet.map((piece) => [piece.id, partOf(slotFor(piece))]),
  );
  /** What went on or came off between two moments, by part. */
  const parts = (one: string[], other: string[]) =>
    new Set(
      [
        ...one.filter((id) => !other.includes(id)),
        ...other.filter((id) => !one.includes(id)),
      ].map((id) => partById.get(id)),
    );

  let before = worn;
  let part: string | undefined;
  const each = steps.flatMap((step) => ("all" in step ? step.all : [step]));
  for (const step of each.toReversed()) {
    if ("all" in step) break;
    if ("piece" in step || "lock" in step || "bagged" in step) continue;
    if ("look" in step || step.choice !== shown) break;
    const touched = [...parts(step.worn, before)];
    if (touched.length === 0) continue;
    part ??= touched[0];
    if (touched.some((each) => each !== part)) break;
    before = step.worn;
  }
  const off = before.filter((id) => partById.has(id) && !worn.includes(id));
  const on = worn.filter((id) => !before.includes(id));
  if (off.length === 0 || on.length === 0) return null;
  const others = looks.filter((_, at) => at !== shown - 1);
  const double = others.some(
    (look) => sameWorn(look, before) || sameWorn(look, worn),
  );
  return double ? null : { off, on };
}
