import { ListPlus, Moon } from "lucide-react";
import type { ReactNode } from "react";
import { PLAN_TINTS } from "@/components/icons";
import { QuickAdd } from "@/components/quick-add";
import { Sheet } from "@/components/sheet";
import type { PlanTiming } from "@/features/travel/timing";
import { DayWeather } from "@/features/weather/day-weather";
import type { Forecast } from "@/features/weather/forecast";
import type { Activity, Outfit, Trip } from "@/lib/database.types";
import { daysBetween, formatMonthDay, formatWeekday } from "@/lib/dates";
import {
  addReturnToStay,
  deleteActivity,
  quickAddActivity,
  saveActivity,
} from "./actions";
import { ActivityForm } from "./activity-form";
import { BackToStay } from "./back-to-stay";
import { CheckOutRow } from "./check-out-row";
import { DayHeading } from "./day-heading";
import { DayRow, MomentMark } from "./day-row";
import { type DayRowItem, DayRows } from "./day-rows";
import { type ItineraryDay, stayName, stayPhrase } from "./days";
import { glueFor } from "./glue";
import { glueRows } from "./glue-rows";
import { mapQuery } from "./maps";
import { PlanRow } from "./plan-row";
import { type Show, shows } from "./show";

/**
 * Whether a check-out belongs just above this plan: the plan is the first
 * one of the day that the check-out is not later than.
 */
function comesBefore(
  stay: Activity,
  plan: Activity,
  planBefore: Activity | undefined,
): boolean {
  const after = (other: Activity | undefined) =>
    Boolean(
      stay.end_time && other?.start_time && other.start_time <= stay.end_time,
    );
  return !after(plan) && (planBefore === undefined || after(planBefore));
}

/**
 * One day of the plan, read from top to bottom: each plan at its time, and
 * between them what the app works out, such as how long is free and when to
 * leave. Narrowed to one kind of plan, only those plans are left.
 */
export function PlanDay({
  spaceKey,
  trip,
  plan,
  show,
  town,
  forecast,
  timings,
  moveTo,
  outfitsFor,
  above,
}: {
  spaceKey: string;
  trip: Trip;
  plan: ItineraryDay;
  show: Show;
  /** The town the day is spent in, to find places on the map. */
  town?: string;
  forecast: Forecast | null;
  timings: Map<string, PlanTiming>;
  /** Where a plan can be moved: every day on the page. */
  moveTo: string[];
  /** What is worn for a plan, and the picker for it. */
  outfitsFor: (
    activity: Activity,
  ) => { worn: Outfit[]; picker: ReactNode } | null;
  /** Shown over the day's name, such as arriving in a new town. */
  above?: ReactNode;
}) {
  const { day, activities, staying } = plan;
  const narrowed = show !== "all";
  // The whole day in time order, which the lines between plans are worked
  // out from even while only one kind of plan is showing.
  const happening = activities.filter((a) => a.status !== "idea");
  const plans = happening.filter((a) => shows(show, a));
  const maybes = activities.filter(
    (a) => a.status === "idea" && shows(show, a),
  );
  // A check-out is part of a stay, so it shows with the stays.
  const withStays = !narrowed || show === "stays";
  const checkingOut = withStays ? plan.checkingOut : [];
  // A day with nothing of the kind being shown steps aside.
  if (narrowed && !plans.length && !maybes.length && !checkingOut.length) {
    return null;
  }
  // Named with the date, since a long trip has more than one Friday.
  const dayName = `${formatWeekday(day)}, ${formatMonthDay(day)}`;
  const glue = glueFor(happening, timings);

  const planRow = (activity: Activity, previous?: Activity) => {
    const outfits = outfitsFor(activity);
    return (
      <PlanRow
        activity={activity}
        spaceKey={spaceKey}
        tripId={trip.id}
        findOnMap={mapQuery(activity, town)}
        comingFrom={previous && mapQuery(previous, town)}
        timing={timings.get(activity.id)}
        sayJourney={narrowed || activity.status === "idea"}
        tripMode={trip.travel_mode}
        moveTo={moveTo}
        tripEnd={trip.end_date}
        worn={outfits?.worn}
        temperature={
          forecast?.hours[`${day}T${activity.start_time?.slice(0, 2)}`]
        }
      >
        {outfits?.picker}
      </PlanRow>
    );
  };
  const checkOutRow = (stay: Activity): DayRowItem => ({
    key: `out-${stay.id}`,
    at: stay.end_time,
    plan: false,
    say: `check out of ${stayName(stay.title)}`,
    node: (
      <CheckOutRow
        stay={stay}
        spaceKey={spaceKey}
        tripId={trip.id}
        tripMode={trip.travel_mode}
      />
    ),
  });

  const rows: DayRowItem[] = [];
  plans.forEach((activity, index) => {
    // A check-out sits in time order: before the first plan that starts
    // after it, or first thing when it has no time yet.
    rows.push(
      ...checkingOut
        .filter((stay) => comesBefore(stay, activity, plans[index - 1]))
        .map(checkOutRow),
    );
    const between = glue.get(activity.id);
    if (between && !narrowed) {
      rows.push(...glueRows(activity, between, timings.get(activity.id)));
    }
    rows.push({
      key: activity.id,
      id: `plan-${activity.id}`,
      at: activity.start_time,
      until: activity.category === "lodging" ? null : activity.end_time,
      plan: true,
      say:
        activity.category === "lodging"
          ? `check in at ${stayName(activity.title)}`
          : activity.title,
      node: planRow(
        activity,
        plans.slice(0, index).findLast((other) => other.location),
      ),
    });
  });
  rows.push(
    ...checkingOut
      .filter(
        (stay) =>
          !plans.some((_, index) =>
            comesBefore(stay, plans[index], plans[index - 1]),
          ),
      )
      .map(checkOutRow),
  );
  if (withStays) {
    staying.forEach((stay, index) => {
      const nights = stay.end_day ? daysBetween(stay.day, stay.end_day) : 0;
      rows.push({
        key: `night-${stay.id}`,
        at: null,
        plan: false,
        node: (
          <DayRow
            mark={
              <MomentMark icon={Moon} tint={`icon-ink ${PLAN_TINTS.lodging}`} />
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-x-3 pb-1">
              <p className="as-typed pt-2 pb-2 text-sm leading-snug text-muted-foreground">
                <span className="font-semibold text-foreground">Tonight</span> ·{" "}
                {stayName(stay.title)}
                {nights > 1 &&
                  `, night ${daysBetween(stay.day, day) + 1} of ${nights}`}
              </p>
              {/* One way back a night: to the stay that began last. */}
              {index === staying.length - 1 && (
                <BackToStay
                  stay={stayPhrase(stay.title)}
                  onAdd={addReturnToStay.bind(null, spaceKey, stay.id, day)}
                  onUndo={deleteActivity.bind(null, spaceKey)}
                />
              )}
            </div>
          </DayRow>
        ),
      });
    });
  }

  return (
    <section aria-label={dayName} id={`day-${day}`} className="scroll-mt-28">
      {above}
      <div className="mb-3 flex items-center justify-between gap-3">
        <DayHeading day={day}>
          {forecast?.days[day] && <DayWeather weather={forecast.days[day]} />}
        </DayHeading>
        <span data-tour="plan-add-detailed" className="inline-flex">
          <Sheet
            title="New plan"
            triggerLabel={`Add a detailed plan for ${dayName}`}
            triggerClassName="grid size-11 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-line/50"
            trigger={<ListPlus className="size-5" />}
          >
            <ActivityForm
              action={saveActivity.bind(null, spaceKey, trip.id, null)}
              day={day}
              tripMode={trip.travel_mode}
            />
          </Sheet>
        </span>
      </div>
      <DayRows day={day} rows={rows} />
      {maybes.length > 0 && (
        <div className="mt-3">
          <h3 className="eyebrow mb-1">Maybe</h3>
          <ul>
            {maybes.map((activity) => (
              <li
                key={activity.id}
                id={`plan-${activity.id}`}
                className="scroll-mt-28"
              >
                {planRow(activity)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {!narrowed && (
        <div data-tour="plan-add" className="mt-3">
          <QuickAdd
            onAdd={quickAddActivity.bind(null, spaceKey, trip.id, day)}
            label={`Add a plan for ${dayName}`}
            placeholder={
              activities.length === 0
                ? "Dinner 7pm, or “sushi?”"
                : "Add another…"
            }
          />
        </div>
      )}
    </section>
  );
}
