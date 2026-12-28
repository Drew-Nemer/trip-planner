"use client";

import { ArrowLeft, Check, X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { ActionButton } from "@/components/action-button";
import { saveActivity, setActivityStatus } from "@/features/itinerary/actions";
import { ActivityForm } from "@/features/itinerary/activity-form";
import { stayName } from "@/features/itinerary/days";
import { planKind } from "@/features/itinerary/kinds";
import { OutfitPicker } from "@/features/schedule/outfit-picker";
import type { Activity } from "@/lib/database.types";
import { formatShortDay, formatTime } from "@/lib/dates";
import { MoveDays } from "./move-days";
import { PlanLooks } from "./plan-looks";
import { PlanPicture } from "./plan-picture";
import { PlanTools } from "./plan-tools";
import { TimeTrack } from "./time-track";
import { trackFor } from "./track";
import type { OpenablePlan, PanelView, TripFacts } from "./types";

/**
 * "Sat, Jan 2 · 7 PM to 9 PM · Harrison's", with whichever parts are known.
 * The place is named once, and its whole address is under Map.
 */
function whenAndWhere(plan: Activity): string {
  const place = plan.location?.split(",")[0].trim();
  const stay = plan.category === "lodging" && plan.end_day;
  const times = [plan.start_time, plan.end_time]
    .filter((time): time is string => Boolean(time))
    .map(formatTime);
  return [
    stay
      ? `${formatShortDay(plan.day)} to ${formatShortDay(stay)}`
      : formatShortDay(plan.day),
    !stay && times.join(" to "),
    place && !plan.title.toLowerCase().includes(place.toLowerCase()) && place,
  ]
    .filter(Boolean)
    .join(" · ");
}

const STATUS: Partial<Record<Activity["status"], string>> = {
  idea: "Maybe",
  done: "Done",
  skipped: "Skipped",
};

/**
 * One plan, opened: its picture, its times, what is worn for it, and four
 * buttons that unfold the rest. The form, moving it and choosing an outfit
 * take the whole panel, with a way back, so nothing opens over anything.
 */
export function OpenedPlan({
  plan,
  trip,
  startsOn,
  onClose,
}: {
  plan: OpenablePlan;
  trip: TripFacts;
  startsOn: PanelView;
  onClose: () => void;
}) {
  const { activity } = plan;
  const [view, setView] = useState(startsOn);
  const heading = useRef<HTMLHeadingElement>(null);
  // Whoever reads the page aloud, or uses it by keyboard, starts at the name.
  // biome-ignore lint/correctness/useExhaustiveDependencies: again for each view
  useEffect(() => heading.current?.focus({ preventScroll: true }), [view]);

  const isStay = activity.category === "lodging";
  const name = isStay ? stayName(activity.title) : activity.title;

  if (view !== "plan") {
    const back = () => (startsOn === view ? onClose() : setView("plan"));
    return (
      <div className="p-4">
        <header className="mb-4 flex items-center gap-1">
          <button
            type="button"
            aria-label={startsOn === view ? "Close" : `Back to ${name}`}
            className="-ml-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-line/50"
            onClick={back}
          >
            {startsOn === view ? (
              <X className="size-5" aria-hidden />
            ) : (
              <ArrowLeft className="size-5" aria-hidden />
            )}
          </button>
          <h2
            ref={heading}
            id="opened-plan"
            tabIndex={-1}
            className="font-display text-2xl leading-tight outline-none"
          >
            {view === "edit" && (isStay ? "Edit stay" : "Edit plan")}
            {view === "move" && "Move to another day"}
            {view === "outfits" && "What to wear"}
          </h2>
        </header>
        {view === "edit" && (
          <ActivityForm
            action={saveActivity.bind(
              null,
              trip.spaceKey,
              trip.tripId,
              activity.id,
            )}
            onSaved={back}
            activity={activity}
            tripMode={trip.tripMode}
          />
        )}
        {view === "move" && (
          <MoveDays plan={activity} trip={trip} onDone={onClose} />
        )}
        {view === "outfits" && (
          <OutfitPicker
            activity={activity}
            outfits={trip.looks.map((look) => look.outfit)}
            worn={new Set(plan.worn)}
            people={trip.people}
            spaceKey={trip.spaceKey}
          />
        )}
      </div>
    );
  }

  const worn = trip.looks.filter((look) => plan.worn.includes(look.outfit.id));
  const dressedFor = planKind(activity).outfit !== "never" || worn.length > 0;
  const status = STATUS[activity.status];
  return (
    <>
      <PlanPicture plan={activity} onClose={onClose} />
      <div className="space-y-3.5 px-4 pt-3 pb-4">
        <header>
          <div className="flex items-start justify-between gap-3">
            <h2
              ref={heading}
              id="opened-plan"
              tabIndex={-1}
              className={`as-typed min-w-0 font-display text-3xl leading-[1.1] break-words outline-none ${
                activity.status === "skipped" ? "line-through" : ""
              }`}
            >
              {name}
            </h2>
            {activity.status === "booked" && (
              <Tag tone="[--tint:var(--success)]">
                <Check className="size-3" aria-hidden /> Booked
              </Tag>
            )}
            {status && <Tag>{status}</Tag>}
          </div>
          <p className="as-typed mt-1 text-sm break-words text-muted-foreground">
            {whenAndWhere(activity)}
          </p>
        </header>
        <TimeTrack stops={trackFor(activity, plan.timing, plan.readyAt)} />
        {dressedFor && (
          <PlanLooks
            planName={activity.title}
            looks={worn}
            trip={trip}
            onChoose={() => setView("outfits")}
          />
        )}
        {activity.notes && (
          <p className="as-typed text-sm whitespace-pre-line break-words text-muted-foreground">
            {activity.notes}
          </p>
        )}
        {activity.status === "idea" && (
          <ActionButton
            action={() =>
              setActivityStatus(trip.spaceKey, activity.id, "planned")
            }
            className="btn btn-primary min-h-11 w-full"
          >
            Pick this
          </ActionButton>
        )}
        <PlanTools plan={plan} trip={trip} onView={setView} onClose={onClose} />
      </div>
    </>
  );
}

function Tag({ tone = "", children }: { tone?: string; children: ReactNode }) {
  return <span className={`tag mt-1.5 shrink-0 ${tone}`}>{children}</span>;
}
