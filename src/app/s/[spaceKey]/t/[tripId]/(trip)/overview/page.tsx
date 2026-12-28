import { CalendarDays, ListChecks, Luggage, Shirt } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { QuickAdd } from "@/components/quick-add";
import { buildItinerary, byTime, stayName } from "@/features/itinerary/days";
import { mapLink, mapQuery } from "@/features/itinerary/maps";
import { listActivities } from "@/features/itinerary/queries";
import { buildOutfitViews, getOutfitLinks } from "@/features/outfits/queries";
import { AreaRow } from "@/features/overview/area-row";
import { DayRows } from "@/features/overview/day-rows";
import {
  directionsFromHere,
  type PlanView,
} from "@/features/overview/plan-view";
import { dayReadiness } from "@/features/overview/readiness";
import { TripStanding } from "@/features/overview/trip-standing";
import { progress, whatIsLeft } from "@/features/packing/group";
import { listPackingItems } from "@/features/packing/queries";
import { PetsAreaRow } from "@/features/pets/pet-links";
import { listPeople } from "@/features/spaces/queries";
import { listStops } from "@/features/stops/queries";
import { layOutRoute, legOn } from "@/features/stops/route";
import { addTodo } from "@/features/todos/actions";
import { listTodos } from "@/features/todos/queries";
import { TodoRow } from "@/features/todos/todo-row";
import { getPlanTimings } from "@/features/travel/queries";
import { getTrip } from "@/features/trips/queries";
import { eachDay } from "@/lib/dates";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Overview" };

/** How many open to-dos the overview lists before pointing at the full page. */
const TODOS_SHOWN = 5;

const count = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

/**
 * A trip's home: where it stands at each level, from the big picture down to
 * what is still to pack and sort out. During the trip its top is today.
 */
export default async function OverviewPage({
  params,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
}) {
  const { spaceKey, tripId } = await params;
  const [
    trip,
    stops,
    activities,
    outfitLinks,
    packingItems,
    todos,
    people,
    timings,
  ] = await Promise.all([
    getTrip(spaceKey, tripId),
    listStops(spaceKey, tripId),
    listActivities(spaceKey, tripId),
    getOutfitLinks(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    listTodos(spaceKey, tripId),
    listPeople(spaceKey),
    getPlanTimings(spaceKey, tripId),
  ]);

  const plans = activities
    .filter((a) => a.status !== "idea" && a.status !== "skipped")
    .sort((a, b) => a.day.localeCompare(b.day) || byTime(a, b));
  const maybes = activities.filter((a) => a.status === "idea");
  const outfits = buildOutfitViews(outfitLinks, packingItems, activities);
  const piecesToPack = new Set(
    outfits.flatMap((outfit) =>
      outfit.pieces.filter((piece) => !piece.packed).map((piece) => piece.id),
    ),
  ).size;
  const packing = progress(packingItems);
  const openTodos = todos.filter((todo) => !todo.done);

  const itinerary = buildItinerary(trip, activities);
  const legs = layOutRoute(
    stops,
    itinerary.map(({ day }) => day),
  );
  const planViews: PlanView[] = activities
    .filter((activity) => activity.status !== "skipped")
    .sort((a, b) => a.day.localeCompare(b.day) || byTime(a, b))
    .map((activity) => {
      const place = mapQuery(activity, legOn(legs, activity.day)?.stop.place);
      const timing = timings.get(activity.id);
      const worn = outfits.filter((outfit) =>
        outfit.plans.some((p) => p.id === activity.id),
      );
      // A piece worn in two of the plan's outfits is still one thing to pack.
      const pieces = new Map(
        worn.flatMap((outfit) =>
          outfit.pieces.map((piece) => [piece.id, piece.packed] as const),
        ),
      );
      return {
        id: activity.id,
        title: activity.title,
        day: activity.day,
        start_time: activity.start_time,
        end_time: activity.end_time,
        status: activity.status,
        category: activity.category,
        mapHref: place && mapLink(place),
        directionsHref: place && directionsFromHere(place),
        drive: timing
          ? {
              minutes: timing.travelMinutes,
              from: timing.from,
              leaveBy: timing.leaveBy,
              getReadyBy: timing.getReadyBy,
            }
          : null,
        outfits: worn.map((outfit) => ({
          id: outfit.id,
          name: outfit.name,
          href: routes.outfit(spaceKey, tripId, outfit.id),
        })),
        pieces: pieces.size,
        toPack: [...pieces.values()].filter((packed) => !packed).length,
      };
    });
  const staying = Object.fromEntries(
    itinerary.map(({ day, staying }) => [
      day,
      staying.map((stay) => stayName(stay.title)),
    ]),
  );
  const days = dayReadiness(
    eachDay(trip.start_date, trip.end_date),
    activities,
    outfits,
  );

  return (
    <div
      data-wide
      className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start"
    >
      <div className="space-y-6">
        <TripStanding
          start={trip.start_date}
          end={trip.end_date}
          plans={planViews}
          staying={staying}
          planHref={routes.trip(spaceKey, tripId)}
          packingHref={routes.packing(spaceKey, tripId)}
        />
        <nav aria-label="Areas of the trip">
          <ul className="card divide-y divide-border overflow-hidden">
            <AreaRow
              href={routes.trip(spaceKey, tripId)}
              icon={CalendarDays}
              title="Plan"
              figure={
                plans.length > 0 ? count(plans.length, "plan") : "Nothing yet"
              }
              detail={
                maybes.length > 0
                  ? `${count(maybes.length, "maybe")} to decide`
                  : plans.length > 0
                    ? "Day by day"
                    : "Add what you want to do"
              }
            />
            <AreaRow
              href={routes.outfits(spaceKey, tripId)}
              icon={Shirt}
              title="Outfits"
              figure={
                outfits.length > 0
                  ? count(outfits.length, "outfit")
                  : "None yet"
              }
              detail={
                outfits.length === 0
                  ? "Plan what to wear"
                  : piecesToPack > 0
                    ? `${count(piecesToPack, "piece")} still to pack`
                    : "Every piece is packed"
              }
            />
            <AreaRow
              href={routes.packing(spaceKey, tripId)}
              icon={Luggage}
              title="Packing"
              figure={
                packing.total === 0
                  ? "Empty list"
                  : packing.done
                    ? "All packed"
                    : `${packing.packed} of ${packing.total} packed`
              }
              detail={
                packing.total === 0
                  ? "List what to bring"
                  : (whatIsLeft(packingItems) ?? undefined)
              }
              progress={
                packing.total > 0 ? packing.packed / packing.total : undefined
              }
            />
            <AreaRow
              href={routes.todos(spaceKey, tripId)}
              icon={ListChecks}
              title="To-dos"
              figure={
                openTodos.length > 0
                  ? `${openTodos.length} to do`
                  : todos.length > 0
                    ? "All done"
                    : "None yet"
              }
              detail={
                todos.length > openTodos.length
                  ? `${todos.length - openTodos.length} done`
                  : "Before you leave"
              }
            />
            <PetsAreaRow spaceKey={spaceKey} tripId={tripId} />
          </ul>
        </nav>
        <DayRows
          days={days}
          people={people}
          spaceKey={spaceKey}
          tripId={tripId}
        />
        {trip.notes && (
          <p className="card whitespace-pre-line p-4 text-muted-foreground">
            {trip.notes}
          </p>
        )}
      </div>

      <section aria-labelledby="overview-todos" className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="overview-todos" className="font-display text-xl">
            To sort out
          </h2>
          <Link
            href={routes.todos(spaceKey, tripId)}
            className="text-sm font-medium text-brand underline-offset-4 hover:underline"
          >
            All to-dos
          </Link>
        </div>
        <QuickAdd
          onAdd={addTodo.bind(null, spaceKey, tripId)}
          label="Add a to-do"
          placeholder="Book the dog sitter"
        />
        {openTodos.length > 0 ? (
          <ul className="card px-1 py-1">
            {openTodos.slice(0, TODOS_SHOWN).map((todo) => (
              <TodoRow
                key={todo.id}
                todo={todo}
                people={people}
                spaceKey={spaceKey}
              />
            ))}
          </ul>
        ) : (
          <p className="card p-5 text-muted-foreground">
            {todos.length > 0
              ? "Everything is sorted."
              : "Bookings, errands, who waters the plants: jot them here."}
          </p>
        )}
        {openTodos.length > TODOS_SHOWN && (
          <p className="text-sm text-muted-foreground">
            And {openTodos.length - TODOS_SHOWN} more on the To-dos page.
          </p>
        )}
      </section>
    </div>
  );
}
