"use client";

import dynamic from "next/dynamic";
import type { Reading, ReadPlan } from "@/features/confirmations/read";

const PasteConfirmation = dynamic(() =>
  import("@/features/confirmations/paste-confirmation").then(
    (module) => module.PasteConfirmation,
  ),
);

type Pasted = {
  booking: ReadPlan | null;
  several: Reading | null;
  note: string | null;
};

/**
 * Reads what was pasted, on the phone. One booking goes into the line like a
 * typed plan; a journey of several is a list to look over. The reader is
 * large, so it is only fetched once something is pasted.
 */
export async function readPasted(raw: string, days: string[]): Promise<Pasted> {
  const [{ readConfirmation }, { saysCancelled }] = await Promise.all([
    import("@/features/confirmations/read"),
    import("@/features/confirmations/cancelled"),
  ]);
  const found = readConfirmation(raw, {
    from: days[0],
    to: days[days.length - 1],
  });
  const plans = found?.plans ?? [];
  if (plans.length > 1) return { booking: null, several: found, note: null };
  const [booking = null] = plans;
  return {
    booking,
    several: null,
    note:
      booking && saysCancelled(raw)
        ? "What you pasted says this booking is cancelled. Only add it if that’s wrong."
        : null,
  };
}

/** Several plans out of one paste, to look over before they are added. */
export function SeveralPlans({
  found,
  days,
  onAdd,
  onDone,
}: {
  found: Reading;
  days: string[];
  onAdd: (plans: ReadPlan[]) => Promise<unknown>;
  onDone: () => void;
}) {
  return (
    <PasteConfirmation
      around={{ from: days[0], to: days[days.length - 1] }}
      found={found}
      onAdd={onAdd}
      onStartOver={onDone}
    />
  );
}
