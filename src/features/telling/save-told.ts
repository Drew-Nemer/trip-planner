import { sendOnce } from "@/components/send-once";
import { type StayToFill, stayToFill } from "@/features/add-plan/stay-to-fill";
import { sayReached } from "@/features/leaving/kept-taps";
import { tick } from "@/features/offline/tick-store";
import type { Leg } from "@/features/packing/leg";
import { type CarriedOut, carryOut, takeAllBack } from "./actions";
import { deedsFor } from "./deeds";
import type { Step } from "./steps";

/**
 * Saves everything on the list, from the phone: the trip keeps what is new and
 * changed, and ticks go the way every tick goes, which also works while the
 * signal is weak. Undo takes all of it back.
 */
export async function saveTold(
  { spaceKey, tripId }: { spaceKey: string; tripId: string },
  steps: Step[],
  leg: Leg,
): Promise<
  | {
      undo: () => Promise<unknown>;
      /** The first booked stay of them. */
      stay: StayToFill | null;
    }
  | { error: string }
> {
  const { deeds, taps } = deedsFor(steps, leg);
  const did: CarriedOut =
    deeds.length > 0
      ? await sendOnce(tripId, deeds, (ids) =>
          carryOut(
            spaceKey,
            tripId,
            deeds.map((deed, at) => ({ ...deed, as: ids[at] })),
          ),
        )
      : { ok: true, done: [], toTick: [] };
  if (!did.ok) return { error: did.error };

  const ticks = [
    ...taps.ticks,
    ...(did.toTick.length > 0 ? [{ ids: did.toTick, isPacked: true }] : []),
  ];
  const send = (isDone: boolean) => {
    for (const { ids, isPacked } of ticks) {
      tick(spaceKey, ids, isPacked === isDone, leg);
    }
    for (const where of taps.reached) {
      sayReached(spaceKey, tripId, { ...where, reached: isDone });
    }
  };
  send(true);
  const stays = did.done.flatMap((one, at) => {
    const deed = deeds[at];
    const isPlan = one.do === "plan" && deed.do === "plan";
    return (isPlan && stayToFill(deed.plan, one.was)) || [];
  });
  return {
    stay: stays[0] ?? null,
    undo: async () => {
      const back =
        did.done.length > 0 && (await takeAllBack(spaceKey, tripId, did.done));
      send(false);
      return back;
    },
  };
}
