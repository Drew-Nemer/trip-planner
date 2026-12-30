import type { ReadPlan } from "@/features/confirmations/read";

/** What a paste turned out to be: one booking, a journey of several, neither. */
export type Pasted = {
  booking: ReadPlan | null;
  several: ReadPlan[] | null;
  note: string | null;
};

/** As many as `addReadPlans` takes at once. */
const MOST = 8;

/** What to know about them before they are added. */
function noteOn(plans: ReadPlan[], isCancelled: boolean): string | null {
  if (plans.length > MOST) {
    return `These are the first ${MOST} of ${plans.length}. Add them, then paste the rest.`;
  }
  if (!isCancelled) return null;
  const kinds = new Set(plans.map(({ category }) => category));
  if (kinds.size > 1) {
    return "What you pasted says a booking is cancelled. Leave out the one that is.";
  }
  return plans.length === 1
    ? "What you pasted says this booking is cancelled. Only add it if that’s wrong."
    : "What you pasted says these bookings are cancelled. Only add them if that’s wrong.";
}

/**
 * Reads what was pasted, on the phone. One booking goes into the line like a
 * typed plan; several, of one seller or of more, are a stack of tickets to look
 * over. The reader is large, so it is only fetched once something is pasted.
 */
export async function readPasted(raw: string, days: string[]): Promise<Pasted> {
  const [{ readBookings }, { saysCancelled }] = await Promise.all([
    import("@/features/confirmations/several"),
    import("@/features/confirmations/cancelled"),
  ]);
  const plans = readBookings(raw, { from: days[0], to: days[days.length - 1] });
  return {
    booking: plans.length === 1 ? plans[0] : null,
    several: plans.length > 1 ? plans.slice(0, MOST) : null,
    note: plans.length > 0 ? noteOn(plans, saysCancelled(raw)) : null,
  };
}
