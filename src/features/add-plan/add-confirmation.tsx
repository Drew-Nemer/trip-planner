"use client";

import { saved } from "@/components/save-failed";
import type { ReadPlan } from "@/features/confirmations/read";
import { changePlan, putBackPlans } from "@/features/itinerary/change-actions";
import { fillStay } from "@/features/stay/fill";
import { type Filled, FillFrom } from "@/features/still-open/fill-from";
import { saysOf } from "@/features/still-open/fill-plan";
import type { StayToFill } from "./stay-to-fill";
import type { OnSending } from "./still-saving";
import type { Saved } from "./way";

/**
 * Asked right after a booked stay was added: its confirmation has the address,
 * the times and the number, so nobody has to type them.
 */
export function AddConfirmation({
  stay,
  spaceKey,
  tripId,
  days,
  canReadMail,
  onSending,
  onDone,
  onLeave,
}: {
  stay: StayToFill;
  spaceKey: string;
  tripId: string;
  days: string[];
  canReadMail: boolean;
  onSending: OnSending;
  onDone: (did: Saved) => void;
  onLeave: () => void;
}) {
  const take = async (booking: ReadPlan): Promise<Filled | null> => {
    const trip = { start_date: days[0], end_date: days[days.length - 1] };
    const { change, added, nights } = fillStay(stay, booking, trip);
    const words = saysOf({
      change,
      added,
      otherDay: nights?.day ?? null,
      otherUntil: nights?.end_day,
    });
    if (Object.keys(change).length === 0) return { says: words };
    const made: { did: Saved | null; error: string | null } = {
      did: null,
      error: null,
    };
    const end = onSending("that confirmation");
    const worked = await saved(async () => {
      const did = await changePlan(
        spaceKey,
        stay.id,
        change,
        undefined,
        stay.notes ?? "",
      );
      if (!did.ok) made.error = did.error;
      else {
        const undo = () => putBackPlans(spaceKey, did.before);
        made.did = { words, undo };
      }
    });
    end(worked);
    if (worked && made.did) onDone(made.did);
    return made.error ? { says: made.error } : null;
  };
  return (
    <section
      aria-labelledby="add-confirmation"
      className="flex shrink-0 flex-col gap-2.5 rounded-[1.1875rem] bg-card p-3"
    >
      <div className="px-0.5">
        <h2 id="add-confirmation" className="as-typed text-lg/6 font-extrabold">
          Add the confirmation?
        </h2>
        <p className="as-typed text-sm font-semibold text-muted-foreground">
          It fills in the address, times and booking number of {stay.title}.
        </p>
      </div>
      <FillFrom
        plan={stay}
        trip={{ spaceKey, tripId, days, canReadMail }}
        onFound={take}
      />
      <button
        type="button"
        onClick={onLeave}
        className="press min-h-11 cursor-pointer self-start rounded-2xl px-2 text-base font-bold text-muted-foreground"
      >
        Not now
      </button>
    </section>
  );
}
