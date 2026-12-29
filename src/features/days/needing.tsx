import "server-only";
import { saveActivity } from "@/features/itinerary/actions";
import { beforeYouGo } from "@/features/itinerary/before-you-go";
import { BeforeYouGoCard } from "@/features/itinerary/before-you-go-card";
import { getTripChecks } from "@/features/itinerary/check-queries";
import { checkLeaving } from "@/features/leaving/check";
import { leavingsOf } from "@/features/leaving/leavings";
import { listLeavingTicks } from "@/features/leaving/queries";
import { walksOutIn } from "@/features/leaving/worn";
import { type OutfitView, shownPieces } from "@/features/outfits/queries";
import { layOutRoute, legOn } from "@/features/stops/route";
import { listTodos } from "@/features/todos/queries";
import type { PlanTiming } from "@/features/travel/timing";
import { getRouteForecast } from "@/features/weather/forecast";
import type { Stamp } from "@/lib/clock";
import type { Activity, PackingItem, Stop, Trip } from "@/lib/database.types";
import { addDays, eachDay } from "@/lib/dates";
import { routes } from "@/lib/routes";
import type { Needing } from "./days";

/** What only the cards for what needs them ask for. */
export async function loadNeeding(spaceKey: string, tripId: string) {
  const [todos, checks, ticks] = await Promise.all([
    listTodos(spaceKey, tripId),
    getTripChecks(spaceKey, tripId),
    listLeavingTicks(spaceKey, tripId),
  ]);
  return { todos, checks, ticks };
}

/** All that may need them. `needsOf` picks what shows, and when. */
export function needingOf({
  spaceKey,
  trip,
  places,
  activities,
  outfits,
  items,
  timings,
  now,
  loaded: { todos, checks, ticks },
}: {
  spaceKey: string;
  trip: Trip;
  places: Stop[];
  activities: Activity[];
  outfits: OutfitView[];
  items: PackingItem[];
  timings: ReadonlyMap<string, PlanTiming>;
  now: Stamp | null;
  loaded: Awaited<ReturnType<typeof loadNeeding>>;
}): Needing {
  const today = now?.slice(0, 10) ?? null;
  const block = beforeYouGo(trip, activities, today, checks);
  return {
    leavings: leavingsOf(trip, activities, places, timings).map((leaving) => {
      const worn = walksOutIn(outfits, leaving).flatMap(shownPieces);
      const { done, tonight, morning } = checkLeaving({
        leaving,
        tripStart: trip.start_date,
        items,
        ticks,
        worn: new Set(worn.map(({ id }) => id)),
      });
      return {
        ...leaving,
        done,
        tonight: tonight.length,
        last: morning.length,
      };
    }),
    todos: todos.filter(({ done, due_date }) => !done && due_date !== null),
    checks: block?.pressing.length ?? 0,
    checkList: block && (
      <BeforeYouGoCard
        unfolded
        block={block}
        openTimes={checks.openTimes}
        spaceKey={spaceKey}
        tripId={trip.id}
        planHref={routes.trip(spaceKey, trip.id)}
        onAdd={saveActivity.bind(null, spaceKey, trip.id, null)}
        tripMode={trip.travel_mode}
      />
    ),
    hasPlace: places.length > 0,
    forecast: comingHours(trip, places, today),
  };
}

/** The weather of today and tomorrow where they are, once the trip is on. */
async function comingHours(
  { start_date, end_date }: Trip,
  places: Stop[],
  today: string | null,
) {
  if (today === null || today < start_date || today > end_date) return null;
  const leg = legOn(layOutRoute(places, eachDay(start_date, end_date)), today);
  if (!leg) return null;
  const { place } = leg.stop;
  const known = await getRouteForecast([{ place, from: leg.from, to: leg.to }]);
  if (!known) return null;
  const until = addDays(today, 2);
  const soon = <Value,>(hours: Record<string, Value> = {}) =>
    Object.fromEntries(
      Object.entries(hours).filter(([hour]) => today <= hour && hour < until),
    );
  return {
    hours: soon(known.hours),
    falling: soon(known.falling),
    fahrenheit: known.fahrenheit,
  };
}
