import { addReadPlans } from "@/features/confirmations/actions";
import { CheckGmail } from "@/features/gmail/check-gmail";
import { AddButton } from "@/features/navigation/add-button";
import { addStop } from "@/features/stops/actions";
import { getTrip } from "@/features/trips/queries";
import { eachDay } from "@/lib/dates";
import { visitorNow } from "@/lib/visitor-clock";
import { quickAddActivity, saveActivity } from "./actions";
import { AddPlanPanel } from "./add-plan-panel";

/** What the add panel needs to know and to save, for one trip. */
export async function addingTo(spaceKey: string, tripId: string) {
  const trip = await getTrip(spaceKey, tripId);
  return {
    days: eachDay(trip.start_date, trip.end_date),
    tripMode: trip.travel_mode,
    onAdd: quickAddActivity.bind(null, spaceKey, tripId),
    onPaste: addReadPlans.bind(null, spaceKey, tripId),
    onSave: saveActivity.bind(null, spaceKey, tripId, null),
    onStop: addStop.bind(null, spaceKey, tripId),
    // Beside pasting a booking: finding them in the mail. Empty until reading
    // Gmail is set up.
    mail: <CheckGmail spaceKey={spaceKey} tripId={tripId} />,
  };
}

/** "+ Plan" for the title strip, the same wherever plans are shown. */
export async function AddPlan({
  spaceKey,
  tripId,
  day,
}: {
  spaceKey: string;
  tripId: string;
  /** The day being looked at, if the page shows just one. */
  day?: string;
}) {
  const [adding, now] = await Promise.all([
    addingTo(spaceKey, tripId),
    visitorNow(),
  ]);
  const { days } = adding;
  const today = now?.slice(0, 10);
  const openOn = [day, today].find((one) => one && days.includes(one));
  return (
    <span data-tour="plan-paste" className="inline-flex">
      <AddButton adds="Plan" title="Add a plan">
        <AddPlanPanel {...adding} openOn={openOn ?? days[0]} />
      </AddButton>
    </span>
  );
}
