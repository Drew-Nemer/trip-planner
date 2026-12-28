import type { PackingItem } from "@/lib/database.types";

/**
 * One thing that can be undone on the dressing screen: what was worn before a
 * piece went on or off, or a piece as it was before it was changed.
 */
export type Step = { worn: string[] } | { piece: PackingItem };

/** What undoing a step does. */
export type Reversal =
  | { off: PackingItem[]; on: PackingItem[] }
  | { piece: PackingItem };

/** Several taps in the Change sheet are one step: back to how it was. */
export function remember(steps: Step[], step: Step): Step[] {
  const last = steps.at(-1);
  const same =
    last &&
    "piece" in last &&
    "piece" in step &&
    last.piece.id === step.piece.id;
  return same ? steps : [...steps, step];
}

function reverse(
  step: Step,
  closet: PackingItem[],
  worn: string[],
): Reversal | null {
  if ("piece" in step) {
    const now = closet.find((piece) => piece.id === step.piece.id);
    const changed =
      now &&
      (now.name !== step.piece.name ||
        JSON.stringify(now.look) !== JSON.stringify(step.piece.look));
    return changed ? { piece: step.piece } : null;
  }
  const off = closet.filter(
    ({ id }) => worn.includes(id) && !step.worn.includes(id),
  );
  const on = closet.filter(
    ({ id }) => step.worn.includes(id) && !worn.includes(id),
  );
  return off.length + on.length > 0 ? { off, on } : null;
}

/**
 * The last step that still makes a difference, what undoing it does, and the
 * steps left after it. Steps already undone another way are passed over.
 */
export function lastStep(
  steps: Step[],
  closet: PackingItem[],
  worn: string[],
): { reversal: Reversal; rest: Step[] } | null {
  for (let at = steps.length - 1; at >= 0; at--) {
    const reversal = reverse(steps[at], closet, worn);
    if (reversal) return { reversal, rest: steps.slice(0, at) };
  }
  return null;
}

const names = (pieces: PackingItem[]) =>
  pieces.map((piece) => piece.name).join(" and ");

/** What the Undo button will do, in words. */
export function undoLabel(reversal: Reversal): string {
  if ("piece" in reversal) return `Undo, back to ${reversal.piece.name}`;
  const { off, on } = reversal;
  return `Undo, ${[
    on.length > 0 && `${names(on)} back on`,
    off.length > 0 && `${names(off)} off`,
  ]
    .filter(Boolean)
    .join(", ")}`;
}
