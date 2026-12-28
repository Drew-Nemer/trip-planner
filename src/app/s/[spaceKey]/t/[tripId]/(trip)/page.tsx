import {
  CalendarDays,
  ClipboardPaste,
  Lightbulb,
  type LucideIcon,
  Shirt,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Empty } from "@/components/empty";
import { PLAN_ICONS, PLAN_TINTS } from "@/components/icons";
import { ExpandGroup } from "@/components/kit/motion";
import { LayerChip } from "@/components/layer-chip";
import { Sheet } from "@/components/sheet";
import { CalendarLink } from "@/features/calendar/calendar-link";
import { addReadPlans } from "@/features/confirmations/actions";
import { PasteConfirmation } from "@/features/confirmations/paste-confirmation";
import { CheckGmail } from "@/features/gmail/check-gmail";
import { buildItinerary } from "@/features/itinerary/days";
import { planKind } from "@/features/itinerary/kinds";
import { PlanDay } from "@/features/itinerary/plan-day";
import { PlanNotices } from "@/features/itinerary/plan-notice";
import { listActivities } from "@/features/itinerary/queries";
import {
  readShow,
  SHOW_VALUES,
  SHOWS,
  type Show,
  shows,
} from "@/features/itinerary/show";
import { PlanOutfits } from "@/features/outfits/plan-outfits";
import { getOutfitLinks } from "@/features/outfits/queries";
import type { View } from "@/features/schedule/layout";
import { PlanViewSwitch } from "@/features/schedule/toolbar";
import { listPeople } from "@/features/spaces/queries";
import { listStops } from "@/features/stops/queries";
import { layOutRoute, legOn } from "@/features/stops/route";
import { StopsStrip } from "@/features/stops/stops-strip";
import { setTripTravelMode } from "@/features/travel/actions";
import { getPlanTimings } from "@/features/travel/queries";
import { TripModeSelect } from "@/features/travel/trip-mode-select";
import { getTrip } from "@/features/trips/queries";
import { getRouteForecast } from "@/features/weather/forecast";
import type { Activity } from "@/lib/database.types";
import { formatDays } from "@/lib/dates";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Plan" };

/** The colour of a kind is worn by its icon, on its tab as on its plans. */
const SHOW_ICONS: Partial<Record<Show, { icon: LucideIcon; tint: string }>> = {
  stays: { icon: PLAN_ICONS.lodging, tint: PLAN_TINTS.lodging },
  travel: { icon: PLAN_ICONS.travel, tint: PLAN_TINTS.travel },
  food: { icon: PLAN_ICONS.food, tint: PLAN_TINTS.food },
  todo: { icon: PLAN_ICONS.activity, tint: PLAN_TINTS.activity },
  maybe: { icon: Lightbulb, tint: PLAN_TINTS.photo },
};

function ShowIcon({ show }: { show: Show }) {
  const found = SHOW_ICONS[show];
  if (!found) return null;
  const { icon: Icon, tint } = found;
  return <Icon className={`size-4 icon-ink ${tint}`} aria-hidden />;
}

export default async function ItineraryPage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{ outfits?: string; show?: string | string[] }>;
}) {
  const { spaceKey, tripId } = await params;
  const search = await searchParams;
  // A layer that can be switched off, to read the plan as a plain itinerary.
  const showOutfits = search.outfits !== "off";
  // One kind of plan at a time: only the stays, only the travel.
  const show = readShow(search.show);
  // Both choices live in the address, so each link keeps the other.
  const planHref = (to: { show?: Show; outfits?: boolean }) => {
    const query = new URLSearchParams();
    if ((to.show ?? show) !== "all") query.set("show", to.show ?? show);
    if (!(to.outfits ?? showOutfits)) query.set("outfits", "off");
    const text = query.toString();
    return `${routes.trip(spaceKey, tripId)}${text ? `?${text}` : ""}`;
  };
  // The calendar opens on three days unless its address says otherwise.
  const calendarHref = (view: View) => {
    const query = new URLSearchParams();
    if (view !== "3days") query.set("view", view);
    if (!showOutfits) query.set("outfits", "off");
    const text = query.toString();
    return `${routes.schedule(spaceKey, tripId)}${text ? `?${text}` : ""}`;
  };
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
    return {
      worn: outfitLinks.outfits.filter((outfit) => worn.has(outfit.id)),
      picker: (
        <PlanOutfits
          activity={activity}
          outfits={outfitLinks.outfits}
          worn={worn}
          people={people}
          spaceKey={spaceKey}
        />
      ),
    };
  };

  // Where a plan can be moved: any day shown on the page.
  const moveTo = days.map(({ day }) => day);
  const narrowed = show !== "all";
  const anyShown = activities.some((activity) => shows(show, activity));

  return (
    <PlanNotices>
      <div className="space-y-10">
        <div className="space-y-3">
          {/* The page's name and its tools share one line, on a phone too. */}
          <div className="flex items-center justify-between gap-2">
            {/* On the smallest phones the menu below already says it. */}
            <h2 className="font-display text-2xl leading-tight max-[359px]:sr-only">
              Plan
            </h2>
            <div className="flex shrink-0 items-center gap-1.5">
              <span data-tour="plan-view" className="inline-flex">
                <PlanViewSwitch
                  current="list"
                  listHref={planHref({})}
                  viewHref={calendarHref}
                />
              </span>
              <span data-tour="plan-paste">
                <Sheet
                  title="Paste a confirmation"
                  triggerLabel="Paste a confirmation"
                  triggerClassName="chip min-h-11 min-w-11 cursor-pointer justify-center hover:border-pine/40"
                  trigger={
                    <>
                      <ClipboardPaste
                        className="size-4 text-pine"
                        aria-hidden
                      />
                      {/* A phone keeps the line with the icon alone. */}
                      <span className="max-sm:sr-only">Paste</span>
                    </>
                  }
                >
                  <PasteConfirmation
                    around={{ from: trip.start_date, to: trip.end_date }}
                    onAdd={addReadPlans.bind(null, spaceKey, tripId)}
                  />
                  <CheckGmail spaceKey={spaceKey} tripId={tripId} />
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
                    href={planHref({ outfits: !showOutfits })}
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
          {activities.length > 0 && (
            // One line of tabs that slides sideways on a phone.
            <nav
              aria-label="Kind of plan"
              data-tour="plan-kinds"
              className="-mx-5 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]"
            >
              {SHOW_VALUES.map((value) => (
                <Link
                  key={value}
                  href={planHref({ show: value })}
                  replace
                  scroll={false}
                  aria-current={value === show ? "true" : undefined}
                  className={`chip min-h-11 shrink-0 snap-start ${value === show ? "chip-on" : ""}`}
                >
                  <ShowIcon show={value} />
                  {SHOWS[value].tab}
                </Link>
              ))}
            </nav>
          )}
          <StopsStrip
            trip={trip}
            stops={stops}
            legs={legs}
            spaceKey={spaceKey}
          />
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
        {narrowed && activities.length > 0 && !anyShown && (
          <div className="card">
            <Empty
              icon={CalendarDays}
              title={`No ${SHOWS[show].none} yet`}
              action={
                <Link href={planHref({ show: "all" })} className="plan-link">
                  Show all plans
                </Link>
              }
            >
              Nothing in this trip is filed under {SHOWS[show].tab} so far.
            </Empty>
          </div>
        )}
        <ExpandGroup>
          {days.map((plan) => {
            const arriving =
              legs.length > 1
                ? legs.find((leg) => leg.from === plan.day)
                : undefined;
            return (
              <PlanDay
                key={plan.day}
                spaceKey={spaceKey}
                trip={trip}
                plan={plan}
                show={show}
                town={legOn(legs, plan.day)?.stop.place}
                forecast={forecast}
                timings={timings}
                moveTo={moveTo}
                outfitsFor={outfitsFor}
                above={
                  arriving && (
                    <h2 className="mb-5 flex items-baseline gap-2 border-b border-line pb-2">
                      <span className="eyebrow text-pine-deep">
                        {arriving.stop.place}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {formatDays(arriving.from, arriving.to)}
                      </span>
                    </h2>
                  )
                }
              />
            );
          })}
        </ExpandGroup>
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
