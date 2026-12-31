import { CalendarDays, MapPin } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Empty } from "@/components/empty";
import { looksOf } from "@/features/board/stops";
import { CalendarLink } from "@/features/calendar/calendar-link";
import { gmailClient } from "@/features/gmail/google";
import { getTripChecks } from "@/features/itinerary/check-queries";
import { buildItinerary, stayName } from "@/features/itinerary/days";
import { listDeletedPlans } from "@/features/itinerary/deleted-plans";
import { goersIn } from "@/features/itinerary/goers";
import { listActivities } from "@/features/itinerary/queries";
import { SHOWS, type Show } from "@/features/itinerary/show";
import { getShownTimings } from "@/features/itinerary/shown-timings";
import { RunningLateFor } from "@/features/late/running-late-for";
import { tripMenu } from "@/features/navigation/queries";
import { NextLineFor } from "@/features/next-step/next-line-for";
import { buildOutfitViews, getOutfitLinks } from "@/features/outfits/queries";
import { isToPack } from "@/features/packing/leg";
import { listPackingItems } from "@/features/packing/queries";
import { landOn, landsOf } from "@/features/pictures/lands";
import { problemOf, rowWords } from "@/features/plan-panel/problems";
import { NIGHTS } from "@/features/sky/nights";
import { type SunTimes, sunTimes } from "@/features/sky/sun";
import { listPeople } from "@/features/spaces/queries";
import { listStops } from "@/features/stops/queries";
import { layOutRoute, legOn } from "@/features/stops/route";
import { inTime } from "@/features/travel/conditions";
import { getGround } from "@/features/travel/queries";
import { dayEnds } from "@/features/travel/ways";
import { getTrip } from "@/features/trips/queries";
import { conditionFor } from "@/features/weather/conditions";
import {
  type DayWeather,
  getRouteForecast,
  getSkyPlace,
  middleOf,
} from "@/features/weather/forecast";
import { townFor, withoutTown } from "@/features/weather/town-for";
import { wornAt } from "@/features/who-goes/who-goes";
import type { Activity } from "@/lib/database.types";
import { daysBetween, formatDays } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { visitorNow } from "@/lib/visitor-clock";
import { buildRows, DayScene, type SceneFacts } from "./day-scene";
import { DayStrip } from "./day-strip";
import { DeletedPlans } from "./deleted-plans";
import { FirstSteps } from "./first-steps";
import { LIST_WIDTH } from "./row-style";
import { townIn } from "./town";

/** A plan says what is still to pack for it from this many days before. */
const PACK_WITHIN = 2;

/** "24° and snow". */
const inWords = (weather: DayWeather | undefined) =>
  weather
    ? `${weather.high}° and ${conditionFor(weather.code).label.toLowerCase()}`
    : null;

/**
 * The whole trip as a list of days, each under its own sky, one after the
 * other from the first morning to the last night.
 */
export async function DayList({
  spaceKey,
  tripId,
  show,
  withLooks,
  openOn,
  tools,
  add,
}: {
  spaceKey: string;
  tripId: string;
  show: Show;
  withLooks: boolean;
  /** The day asked for in the address, if any. */
  openOn: string | undefined;
  /** The strip's own: how to look at the trip, and its add button. */
  tools: ReactNode;
  add: ReactNode;
}) {
  const [
    trip,
    stops,
    activities,
    links,
    items,
    timings,
    people,
    now,
    menu,
    { findings },
    { ground, known },
    deleted,
  ] = await Promise.all([
    getTrip(spaceKey, tripId),
    listStops(spaceKey, tripId),
    listActivities(spaceKey, tripId),
    getOutfitLinks(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    getShownTimings(spaceKey, tripId),
    listPeople(spaceKey),
    visitorNow(),
    tripMenu(spaceKey, tripId),
    getTripChecks(spaceKey, tripId),
    getGround(spaceKey, tripId),
    listDeletedPlans(spaceKey, tripId),
  ]);
  const itinerary = buildItinerary(trip, activities);
  const legs = layOutRoute(
    stops,
    itinerary.map(({ day }) => day),
  );
  // With no stops named, the first address that says its town will do.
  const somewhere =
    activities.map((plan) => townIn(plan.location)).find(Boolean) ?? null;
  const placeOn = (day: string) => {
    const leg = legOn(legs, day);
    return leg ? townFor(leg.stop.place, activities) : somewhere;
  };
  const places = [
    ...new Set(itinerary.flatMap(({ day }) => placeOn(day) ?? [])),
  ];
  const [forecast, ...found] = await Promise.all([
    inTime(
      getRouteForecast(
        legs.length > 0
          ? legs.map(({ stop, from, to }) => ({
              place: townFor(stop.place, activities),
              from,
              to,
            }))
          : somewhere
            ? [{ place: somewhere, from: trip.start_date, to: trip.end_date }]
            : [],
      ),
    ),
    ...places.map(
      async (place) => (await inTime(getSkyPlace(place))) ?? middleOf(place),
    ),
  ]);
  const sunOn = (day: string): SunTimes => {
    const place = placeOn(day);
    return sunTimes(place ? found[places.indexOf(place)] : null, day);
  };

  const lands = landsOf({ trip, stops, plans: activities });
  const nightOn = (day: string) => NIGHTS[landOn(lands, day).scene];

  const outfits = buildOutfitViews(links, items, activities);
  const looks = looksOf(outfits, (id) => routes.outfit(spaceKey, tripId, id));
  const today = now?.slice(0, 10) ?? null;
  const outfitById = new Map(outfits.map((outfit) => [outfit.id, outfit]));
  const isWorn = wornAt(people);
  const pickedFor = (plan: Activity) =>
    links.activities
      .filter((link) => link.activity_id === plan.id)
      .map((link) => link.outfit_id)
      .filter((id) => isWorn(plan, outfitById.get(id)));
  // An outfit with no clothes in it yet is still to pick.
  const wornFor = (plan: Activity) =>
    pickedFor(plan).filter((id) => looks[id]?.pieces.length > 0);
  // Only what is near: the same red on every day of a long trip says nothing,
  // and Packing has the whole of it.
  const toPackFor = (plan: Activity) => {
    const away = today ? daysBetween(today, plan.day) : null;
    if (away === null || away < 0 || away > PACK_WITHIN) return [];
    return pickedFor(plan).flatMap(
      (id) => looks[id]?.bag.filter(isToPack) ?? [],
    );
  };
  const goersOf = goersIn(people, outfits);
  const facts: SceneFacts = {
    spaceKey,
    trip,
    show,
    timings,
    withLooks,
    wornFor,
    toPackFor,
    problemWith: (plan) => rowWords(problemOf(findings, plan.id)),
    goersOf,
    namesOf: (plan) => {
      const goers = goersOf(plan);
      return people
        .filter(({ id }) => goers?.includes(id))
        .map(({ name }) => name);
    },
    endsOf: (day) => dayEnds(ground, day, known),
    stays: activities
      .filter(({ category }) => category === "lodging")
      .map(({ title }) => stayName(title)),
    people,
    today,
  };

  const narrowed = show !== "all";
  const drawn = itinerary
    .map((plan, index) => {
      const sun = sunOn(plan.day);
      const built = buildRows(plan, facts, sun, {
        first: index === 0,
        last: index === itinerary.length - 1,
      });
      return { plan, sun, built };
    })
    // While one kind is showing, a day with none of it steps aside.
    .filter(({ built }) => !narrowed || built.rows.length > 0);

  /** Where a trip with no plans can begin. */
  const firstToFill =
    activities.length === 0 &&
    drawn.find(({ plan }) => !today || plan.day >= today)?.plan.day;
  // With nothing of a kind to show, the strip still says which days these are.
  const days = (
    drawn.length > 0 ? drawn.map(({ plan }) => plan) : itinerary
  ).map(({ day }) => ({ day, high: forecast?.days[day]?.high ?? null }));
  const strip = (
    <DayStrip
      menu={menu}
      zoom={{ spaceKey, trip, look: "calendar", days: 1 }}
      days={days}
      openOn={openOn}
      nowOnServer={now}
      tools={tools}
      add={add}
    />
  );
  if (drawn.length === 0) {
    return (
      <>
        {strip}
        <div className="grid flex-1 place-items-center bg-linear-to-b from-[#bcd8e8] to-[#f6e2d0] px-5 pt-(--frame-top) pb-(--frame-bottom)">
          <Empty
            icon={CalendarDays}
            title={`No ${SHOWS[show].none} yet`}
            action={
              <Link href={routes.trip(spaceKey, tripId)} className="plan-link">
                Show all plans
              </Link>
            }
          />
        </div>
      </>
    );
  }
  const late = <RunningLateFor spaceKey={spaceKey} tripId={tripId} />;
  return (
    <div
      data-day-list
      // Sideways, a finger goes to another day: see `DayStrip`.
      className="flex-1 touch-pan-y touch-pinch-zoom overflow-x-clip bg-[#4c54a3] pb-[calc(var(--frame-bottom)+var(--tray,0rem)+1.5rem)] md:bg-[#545fa9]"
    >
      {strip}
      {drawn.map(({ plan, sun, built }, index) => {
        const arriving =
          legs.length > 1
            ? legs.find((leg) => leg.from === plan.day)
            : undefined;
        // An empty trip says what to do first in its own way, see `FirstSteps`.
        const hasNext = index === 0 && show === "all" && activities.length > 0;
        return (
          <DayScene
            key={plan.day}
            plan={plan}
            built={built}
            facts={facts}
            sun={sun}
            first={index === 0}
            night={nightOn(plan.day)}
            firstSteps={
              plan.day === firstToFill && (
                <FirstSteps
                  from={plan.day}
                  until={trip.end_date}
                  gmailFor={gmailClient() && { spaceKey, tripId }}
                />
              )
            }
            weather={inWords(forecast?.days[plan.day])}
            late={plan.day === today && late}
            nowOnServer={now}
            deleted={
              !narrowed && (
                <DeletedPlans
                  spaceKey={spaceKey}
                  plans={deleted.get(plan.day) ?? []}
                />
              )
            }
            above={
              (hasNext || arriving) && (
                <div className="grid gap-2.5">
                  {hasNext && (
                    <NextLineFor spaceKey={spaceKey} tripId={tripId} />
                  )}
                  {arriving && (
                    <p className="as-typed flex items-center gap-1.5 px-1.5 text-sm font-bold">
                      <MapPin
                        className="size-4"
                        strokeWidth={2.4}
                        aria-hidden
                      />
                      {arriving.stop.place},{" "}
                      {formatDays(arriving.from, arriving.to)}
                    </p>
                  )}
                </div>
              )
            }
            below={
              index === drawn.length - 1 && (
                <TripEnd
                  calendar={routes.calendar(spaceKey, tripId)}
                  weather={forecast?.place ?? null}
                  noTown={withoutTown(
                    legs.map(({ stop }) => stop.place),
                    activities,
                  )}
                  roads={timings.size > 0}
                />
              )
            }
          />
        );
      })}
    </div>
  );
}

/** On the last night's snow: the trip in her own calendar, and the credits. */
function TripEnd({
  calendar,
  weather,
  noTown,
  roads,
}: {
  calendar: string;
  /** The place the forecast is for. */
  weather: string | null;
  /** A state named as the place, with no town known in it. */
  noTown: string | null;
  roads: boolean;
}) {
  return (
    <footer className={`${LIST_WIDTH} px-4 pt-6`}>
      {/* Some nights are too dark for its words. */}
      <div
        data-tour="plan-calendar"
        className="rounded-2xl border border-white/85 bg-white/86"
      >
        <CalendarLink path={calendar} />
      </div>
      {noTown && (
        <p className={`pt-3 text-center text-sm font-medium ${ON_LAND}`}>
          Weather needs a town in {noTown}. Add where you’re staying, and it
          shows up here.
        </p>
      )}
      {(weather || roads) && (
        <p className={`pt-3 text-center text-xs font-medium ${ON_LAND}`}>
          {weather && (
            <Credit href="https://open-meteo.com/">
              {`Weather for ${weather}: Open-Meteo`}
            </Credit>
          )}
          {weather && roads && " · "}
          {roads && (
            <Credit href="https://www.openstreetmap.org/copyright">
              Drive times: © OpenStreetMap contributors
            </Credit>
          )}
        </p>
      )}
    </footer>
  );
}

/** White on the land at night, with its own shade where snow lies behind it. */
const ON_LAND =
  "text-white [text-shadow:0_0_2px_rgb(24_24_70/0.9),0_0_6px_rgb(24_24_70/0.9),0_0_10px_rgb(24_24_70/0.7)]";

function Credit({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="underline decoration-white/50 underline-offset-2"
    >
      {children}
    </a>
  );
}
