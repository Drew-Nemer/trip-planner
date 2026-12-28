import {
  BedDouble,
  CalendarDays,
  ClipboardPaste,
  ListPlus,
  Shirt,
} from "lucide-react";
import type { Metadata } from "next";
import { Fragment } from "react";
import { Empty } from "@/components/empty";
import { LayerChip } from "@/components/layer-chip";
import { QuickAdd } from "@/components/quick-add";
import { Sheet } from "@/components/sheet";
import { CalendarLink } from "@/features/calendar/calendar-link";
import { addReadPlans } from "@/features/confirmations/actions";
import { PasteConfirmation } from "@/features/confirmations/paste-confirmation";
import {
  addReturnToStay,
  deleteActivity,
  quickAddActivity,
  saveActivity,
} from "@/features/itinerary/actions";
import { ActivityCard } from "@/features/itinerary/activity-card";
import { ActivityForm } from "@/features/itinerary/activity-form";
import { BackToStay } from "@/features/itinerary/back-to-stay";
import { CheckOutRow } from "@/features/itinerary/check-out-row";
import { DayHeading } from "@/features/itinerary/day-heading";
import { buildItinerary, stayName } from "@/features/itinerary/days";
import { planKind } from "@/features/itinerary/kinds";
import { mapQuery } from "@/features/itinerary/maps";
import { PlanNotices } from "@/features/itinerary/plan-notice";
import { listActivities } from "@/features/itinerary/queries";
import { PlanOutfits } from "@/features/outfits/plan-outfits";
import { getOutfitLinks } from "@/features/outfits/queries";
import { listPeople } from "@/features/spaces/queries";
import { listStops } from "@/features/stops/queries";
import { layOutRoute, legOn } from "@/features/stops/route";
import { StopsStrip } from "@/features/stops/stops-strip";
import { setTripTravelMode } from "@/features/travel/actions";
import { getPlanTimings } from "@/features/travel/queries";
import { TripModeSelect } from "@/features/travel/trip-mode-select";
import { getTrip } from "@/features/trips/queries";
import { DayWeather } from "@/features/weather/day-weather";
import { getRouteForecast } from "@/features/weather/forecast";
import type { Activity } from "@/lib/database.types";
import { formatDays, formatMonthDay, formatWeekday } from "@/lib/dates";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Plan" };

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

export default async function ItineraryPage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{ outfits?: string }>;
}) {
  const { spaceKey, tripId } = await params;
  // A layer that can be switched off, to read the plan as a plain itinerary.
  const showOutfits = (await searchParams).outfits !== "off";
  const [trip, stops, activities, outfitLinks, people, timings] =
    await Promise.all([
      getTrip(spaceKey, tripId),
      listStops(spaceKey, tripId),
      listActivities(spaceKey, tripId),
      getOutfitLinks(spaceKey, tripId),
      listPeople(spaceKey),
      getPlanTimings(spaceKey, tripId),
    ]);
  const days = buildItinerary(trip, activities);
  const legs = layOutRoute(
    stops,
    days.map(({ day }) => day),
  );
  const forecast = await getRouteForecast(
    legs.map(({ stop, from, to }) => ({ place: stop.place, from, to })),
  );
  const outfitsFor = (activity: Activity) => {
    if (!showOutfits) return null;
    const worn = new Set(
      outfitLinks.activities
        .filter((link) => link.activity_id === activity.id)
        .map((link) => link.outfit_id),
    );
    // Waking up, getting ready, sleeping and packing are not dressed for, so
    // they don't offer an outfit. One already picked still shows.
    if (worn.size === 0 && planKind(activity).outfit === "never") return null;
    return (
      <PlanOutfits
        activity={activity}
        outfits={outfitLinks.outfits}
        worn={worn}
        people={people}
        spaceKey={spaceKey}
      />
    );
  };

  // Where a plan can be moved: any day shown on the page.
  const moveTo = days.map(({ day }) => day);

  return (
    <PlanNotices>
      <div className="space-y-10">
        {/* On a phone the tools drop under the stops, so no chip is squeezed. */}
        <div className="flex flex-wrap items-start gap-2">
          <div className="min-w-0 flex-1 basis-56">
            <StopsStrip
              trip={trip}
              stops={stops}
              legs={legs}
              spaceKey={spaceKey}
            />
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <span data-tour="plan-paste">
              <Sheet
                title="Paste a confirmation"
                triggerLabel="Paste a confirmation"
                triggerClassName="chip cursor-pointer hover:border-pine/40"
                trigger={
                  <>
                    <ClipboardPaste className="size-4 text-pine" aria-hidden />
                    Paste
                  </>
                }
              >
                <PasteConfirmation
                  around={{ from: trip.start_date, to: trip.end_date }}
                  onAdd={addReadPlans.bind(null, spaceKey, tripId)}
                />
              </Sheet>
            </span>
            <TripModeSelect
              mode={trip.travel_mode}
              onChange={setTripTravelMode.bind(null, spaceKey, tripId)}
            />
            {activities.length > 0 && (
              <nav aria-label="What the plan shows">
                <LayerChip
                  on={showOutfits}
                  href={`${routes.trip(spaceKey, tripId)}${showOutfits ? "?outfits=off" : ""}`}
                  title={showOutfits ? "Hide outfits" : "Show outfits"}
                >
                  <Shirt className="size-4" aria-hidden />
                  {/* The shirt says it on a phone, where the row is short. */}
                  <span className="max-sm:sr-only">Outfits</span>
                  <span className="sr-only">
                    {showOutfits ? "are showing" : "are hidden"}
                  </span>
                </LayerChip>
              </nav>
            )}
          </div>
        </div>
        {trip.notes && (
          <p className="card whitespace-pre-line p-4 text-muted-foreground">
            {trip.notes}
          </p>
        )}
        {activities.length === 0 && (
          <div className="card">
            <Empty icon={CalendarDays} title="No plans yet">
              The train up, check-in, dinners, the ski day. Type one under a
              day, or paste a confirmation.
            </Empty>
          </div>
        )}
        {days.map(({ day, activities, staying, checkingOut }) => {
          const plans = activities.filter((a) => a.status !== "idea");
          const maybes = activities.filter((a) => a.status === "idea");
          const arriving =
            legs.length > 1 ? legs.find((leg) => leg.from === day) : undefined;
          const town = legOn(legs, day)?.stop.place;
          // Named with the date, since a long trip has more than one Friday.
          const dayName = `${formatWeekday(day)}, ${formatMonthDay(day)}`;
          return (
            <section key={day} aria-label={dayName}>
              {arriving && (
                <h2 className="mb-5 flex items-baseline gap-2 border-b border-line pb-2">
                  <span className="eyebrow text-pine-deep">
                    {arriving.stop.place}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {formatDays(arriving.from, arriving.to)}
                  </span>
                </h2>
              )}
              <div className="mb-3 flex items-center justify-between gap-3">
                <DayHeading day={day}>
                  {forecast?.days[day] && (
                    <DayWeather weather={forecast.days[day]} />
                  )}
                </DayHeading>
                <span data-tour="plan-add-detailed" className="inline-flex">
                  <Sheet
                    title="New plan"
                    triggerLabel={`Add a detailed plan for ${dayName}`}
                    triggerClassName="grid size-11 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-line/50"
                    trigger={<ListPlus className="size-5" />}
                  >
                    <ActivityForm
                      action={saveActivity.bind(null, spaceKey, tripId, null)}
                      day={day}
                      tripMode={trip.travel_mode}
                    />
                  </Sheet>
                </span>
              </div>

              <div className="space-y-2.5">
                {plans.map((activity, index) => {
                  const previous = plans
                    .slice(0, index)
                    .findLast((plan) => plan.location);
                  // A check-out sits in time order: before the first plan that
                  // starts after it, or first thing when it has no time yet.
                  const leavingFirst = checkingOut.filter((stay) =>
                    comesBefore(stay, activity, plans[index - 1]),
                  );
                  return (
                    <Fragment key={activity.id}>
                      {leavingFirst.map((stay) => (
                        <CheckOutRow
                          key={stay.id}
                          stay={stay}
                          spaceKey={spaceKey}
                          tripId={tripId}
                          tripMode={trip.travel_mode}
                        />
                      ))}
                      <ActivityCard
                        activity={activity}
                        spaceKey={spaceKey}
                        tripId={tripId}
                        findOnMap={mapQuery(activity, town)}
                        comingFrom={previous && mapQuery(previous, town)}
                        timing={timings.get(activity.id)}
                        tripMode={trip.travel_mode}
                        moveTo={moveTo}
                        temperature={
                          forecast?.hours[
                            `${activity.day}T${activity.start_time?.slice(0, 2)}`
                          ]
                        }
                      >
                        {outfitsFor(activity)}
                      </ActivityCard>
                    </Fragment>
                  );
                })}
                {checkingOut
                  .filter(
                    (stay) =>
                      !plans.some((_, index) =>
                        comesBefore(stay, plans[index], plans[index - 1]),
                      ),
                  )
                  .map((stay) => (
                    <CheckOutRow
                      key={stay.id}
                      stay={stay}
                      spaceKey={spaceKey}
                      tripId={tripId}
                      tripMode={trip.travel_mode}
                    />
                  ))}
                {maybes.length > 0 && (
                  <div className="space-y-2.5 pt-1">
                    <p className="eyebrow">Maybe</p>
                    {maybes.map((activity) => (
                      <ActivityCard
                        key={activity.id}
                        activity={activity}
                        spaceKey={spaceKey}
                        tripId={tripId}
                        findOnMap={mapQuery(activity, town)}
                        timing={timings.get(activity.id)}
                        tripMode={trip.travel_mode}
                        moveTo={moveTo}
                      >
                        {outfitsFor(activity)}
                      </ActivityCard>
                    ))}
                  </div>
                )}
                <div data-tour="plan-add">
                  <QuickAdd
                    onAdd={quickAddActivity.bind(null, spaceKey, tripId, day)}
                    label={`Add a plan for ${dayName}`}
                    placeholder={
                      activities.length === 0
                        ? "Dinner 7pm, or “sushi?”"
                        : "Add another…"
                    }
                  />
                </div>
                {staying.map((stay) => (
                  <div
                    key={stay.id}
                    className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1"
                  >
                    <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <BedDouble className="size-4" /> Tonight:{" "}
                      <span className="as-typed">{stayName(stay.title)}</span>
                    </p>
                    <BackToStay
                      stay={stayName(stay.title)}
                      onAdd={addReturnToStay.bind(null, spaceKey, stay.id, day)}
                      onUndo={deleteActivity.bind(null, spaceKey)}
                    />
                  </div>
                ))}
              </div>
            </section>
          );
        })}
        <footer className="space-y-3">
          <div data-tour="plan-calendar">
            <CalendarLink path={routes.calendar(spaceKey, tripId)} />
          </div>
          <p className="text-center text-xs text-muted-foreground">
            Your calendar keeps itself up to date as the plan changes.
            {forecast && (
              <>
                {" "}
                Weather for {forecast.place} by{" "}
                <a
                  href="https://open-meteo.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  Open-Meteo
                </a>
                .
              </>
            )}
            {timings.size > 0 && (
              <>
                {" "}
                Travel times you did not type in are road estimates without
                traffic, from{" "}
                <a
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  © OpenStreetMap contributors
                </a>{" "}
                (
                <a
                  href="https://www.openstreetmap.org/fixthemap"
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  fix the map
                </a>
                ). Tap Directions for live traffic.
              </>
            )}
          </p>
        </footer>
      </div>
    </PlanNotices>
  );
}
