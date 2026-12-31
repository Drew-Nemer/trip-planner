"use server";

import { setTimesTogether } from "@/features/itinerary/check-actions";
import type { PlanSlot } from "@/features/itinerary/slots";
import { type Placed, placePlan, putBack } from "@/features/shelf/actions";

type Moved = { id: string; from: PlanSlot; to: PlanSlot };

/**
 * Moves the rest of a day that runs late, in one save, so that the signal
 * can't go halfway. The plan to skip waits with the ideas. When one of them
 * can't be moved, none is: half a day moved is worse than none.
 */
export async function moveLateDay(
  spaceKey: string,
  moves: Moved[],
  skipId: string | null,
): Promise<{ moved: string[]; left: Placed | null }> {
  const moved = moves.length > 0 ? await setTimesTogether(spaceKey, moves) : [];
  if (!skipId) return { moved, left: null };
  try {
    const left = await placePlan(spaceKey, skipId, { to: "shelf" });
    return { moved, left };
  } catch (error) {
    const back = moves.filter(({ id }) => moved.includes(id)).map(turned);
    if (back.length > 0) await setTimesTogether(spaceKey, back);
    throw error;
  }
}

/** The way back for both. Doing it twice is the same as doing it once. */
export async function undoLateDay(
  spaceKey: string,
  tripId: string,
  back: Moved[],
  was: Placed["undo"],
) {
  if (back.length > 0) await setTimesTogether(spaceKey, back);
  if (was.length > 0) await putBack(spaceKey, tripId, was);
}

const turned = ({ id, from, to }: Moved): Moved => ({ id, from: to, to: from });
