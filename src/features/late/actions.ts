"use server";

import { putBackPlans } from "@/features/itinerary/change-actions";
import { setTimesTogether } from "@/features/itinerary/check-actions";
import type { PlanSlot } from "@/features/itinerary/slots";
import { type Placed, placePlan } from "@/features/shelf/actions";
import type { PutBack } from "@/lib/stays";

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

/**
 * The way back for both. Doing it twice is the same as doing it once. What
 * somebody changed since stays, and `stays` says so.
 */
export async function undoLateDay(
  spaceKey: string,
  back: Moved[],
  before: Placed["undo"],
): Promise<PutBack> {
  const moved = back.length > 0 ? await setTimesTogether(spaceKey, back) : [];
  const { stays } = await putBackPlans(spaceKey, before);
  if (stays || moved.length === back.length) return { stays };
  return { stays: "What has changed since stays as it is now" };
}

const turned = ({ id, from, to }: Moved): Moved => ({ id, from: to, to: from });
