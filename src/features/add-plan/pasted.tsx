import type { ReadPlan } from "@/features/confirmations/read";

/** What a paste turned out to be: one booking, a journey of several, neither. */
export type Pasted = {
  booking: ReadPlan | null;
  several: ReadPlan[] | null;
  note: string | null;
};

/**
 * Reads what was pasted, on the phone. One booking goes into the line like a
 * typed plan; a journey of several is a stack of tickets to look over. The
 * reader is large, so it is only fetched once something is pasted.
 */
export async function readPasted(raw: string, days: string[]): Promise<Pasted> {
  const [{ readConfirmation }, { saysCancelled }] = await Promise.all([
    import("@/features/confirmations/read"),
    import("@/features/confirmations/cancelled"),
  ]);
  const plans =
    readConfirmation(raw, { from: days[0], to: days[days.length - 1] })
      ?.plans ?? [];
  const isOne = plans.length === 1;
  return {
    booking: isOne ? plans[0] : null,
    several: plans.length > 1 ? plans : null,
    note:
      plans.length > 0 && saysCancelled(raw)
        ? `What you pasted says ${isOne ? "this booking is" : "these bookings are"} cancelled. Only add ${isOne ? "it" : "them"} if that’s wrong.`
        : null,
  };
}
