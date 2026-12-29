import { CalendarDays, ListChecks } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Empty } from "@/components/empty";
import { AREA_ICONS, AREA_TINTS } from "@/components/icons";
import { QuickAdd } from "@/components/quick-add";
import { PeopleRow } from "@/features/invite/people-row";
import { saveActivity } from "@/features/itinerary/actions";
import { AddPlan, addingTo } from "@/features/itinerary/add-plan";
import { beforeYouGo } from "@/features/itinerary/before-you-go";
import { BeforeYouGoCard } from "@/features/itinerary/before-you-go-card";
import { getTripChecks } from "@/features/itinerary/check-queries";
import { buildItinerary, byTime, stayName } from "@/features/itinerary/days";
import { directionsLink, mapLink, mapQuery } from "@/features/itinerary/maps";
import { listActivities } from "@/features/itinerary/queries";
import { TitleBar } from "@/features/navigation/title-bar";
import { TripTools } from "@/features/navigation/trip-tools";
import { buildOutfitViews, getOutfitLinks } from "@/features/outfits/queries";
import { addPlace } from "@/features/overview/actions";
import { AreaRow } from "@/features/overview/area-row";
import { DayRows } from "@/features/overview/day-rows";
import type { PlanView } from "@/features/overview/plan-view";
import { dayReadiness } from "@/features/overview/readiness";
import { tripStage } from "@/features/overview/timeline";
import { TripStanding } from "@/features/overview/trip-standing";
import { packFor } from "@/features/packing/actions";
import { progress, whatIsLeft } from "@/features/packing/group";
import { forLeg, legOf } from "@/features/packing/leg";
import { listPackingItems } from "@/features/packing/queries";
import { PetsAreaRow } from "@/features/pets/pet-links";
import { listPeople } from "@/features/spaces/queries";
import { listStops } from "@/features/stops/queries";
import { layOutRoute, legOn } from "@/features/stops/route";
import { addTodo } from "@/features/todos/actions";
import { listTodos } from "@/features/todos/queries";
import { TodoRow } from "@/features/todos/todo-row";
import { getPlanTimings } from "@/features/travel/queries";
import { reachedBy } from "@/features/travel/spare";
import { journeyWords } from "@/features/travel/timing";
import { getTrip } from "@/features/trips/queries";
import { eachDay } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { visitorNow } from "@/lib/visitor-clock";

export const metadata: Metadata = { title: "Trip" };

/** How many open to-dos the overview lists before pointing at the full page. */
const TODOS_SHOWN = 5;

const count = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

/**
 * A trip's home: where it stands at each level, from the big picture down to
 * what is still to pack and sort out. During the trip its top is today.
 */
type Props = { params: Promise<{ spaceKey: string; tripId: string }> };

export default async function OverviewPage({ params }: Props) {
  const { spaceKey, tripId } = await params;
  return (
    <>
      <TitleBar
        spaceKey={spaceKey}
        tripId={tripId}
        tools={<TripTools spaceKey={spaceKey} tripId={tripId} />}
        add={<AddPlan spaceKey={spaceKey} tripId={tripId} />}
      />
      <Overview params={params} />
    </>
  );
}

async function Overview({ params }: Props) {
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
    checks,
  ] = await Promise.all([
    getTrip(spaceKey, tripId),
    listStops(spaceKey, tripId),
    listActivities(spaceKey, tripId),
    getOutfitLinks(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    listTodos(spaceKey, tripId),
    listPeople(spaceKey),
    getPlanTimings(spaceKey, tripId),
    getTripChecks(spaceKey, tripId),
  ]);
  const now = await visitorNow();
  const today = now?.slice(0, 10) ?? null;
  const phase = today && tripStage(trip.start_date, trip.end_date, today).phase;
  // A trip that is over has nothing left to get ready.
  const over = phase === "after";
  // Before they go, and only then: on the trip itself, a list of what is
  // still missing would read as a backlog.
  const beforeTheTrip =
    phase === "before" ? beforeYouGo(trip, activities, today, checks) : null;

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
  // The outfits above go by what was packed on the way out. The list itself
  // counts whichever way the household is packing for.
  const goingHome = legOf(trip) === "home";
  const toBring = forLeg(packingItems, legOf(trip));
  const packing = progress(toBring);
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
        directionsHref:
          place &&
          directionsLink(null, place, reachedBy(activity, trip.travel_mode)),
        drive: timing
          ? {
              words: journeyWords(timing, timing.from),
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

  // Day by day only says something once a day has a plan or an outfit.
  const showDays = activities.length > 0 || outfits.length > 0;

  return (
    // One column on a phone, two on a computer, and on a large screen the
    // days get a column of their own, so the width is used.
    <div
      data-wide
      className={`grid grid-cols-1 gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start ${
        showDays
          ? "2xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,0.9fr)]"
          : ""
      }`}
    >
      <div className="space-y-6 lg:col-start-1">
        <TripStanding
          start={trip.start_date}
          end={trip.end_date}
          nowOnServer={now}
          plans={planViews}
          staying={staying}
          planHref={routes.trip(spaceKey, tripId)}
          packingHref={routes.packing(spaceKey, tripId)}
          packedForHome={
            goingHome ? `${packing.packed} of ${packing.total} packed` : null
          }
          onRepack={packFor.bind(null, spaceKey, tripId, "home")}
          adding={await addingTo(spaceKey, tripId)}
          onAddPlace={
            stops.length === 0 && !over
              ? addPlace.bind(null, spaceKey, tripId)
              : undefined
          }
        />
        {beforeTheTrip && (
          <BeforeYouGoCard
            block={beforeTheTrip}
            openTimes={checks.openTimes}
            spaceKey={spaceKey}
            tripId={tripId}
            planHref={routes.trip(spaceKey, tripId)}
            onAdd={saveActivity.bind(null, spaceKey, tripId, null)}
            tripMode={trip.travel_mode}
          />
        )}
        <nav aria-label="Areas of the trip">
          <ul className="card divide-y divide-border overflow-hidden">
            <AreaRow
              href={routes.trip(spaceKey, tripId)}
              icon={CalendarDays}
              tint={AREA_TINTS.plan}
              title="Plans"
              figure={
                plans.length > 0 ? count(plans.length, "plan") : "No plans yet"
              }
              detail={
                maybes.length > 0
                  ? `${count(maybes.length, "maybe")} to decide`
                  : plans.length > 0
                    ? "Day by day"
                    : over
                      ? undefined
                      : "Add what you want to do"
              }
            />
            <AreaRow
              href={routes.outfits(spaceKey, tripId)}
              icon={AREA_ICONS.outfits}
              tint={AREA_TINTS.outfits}
              title="Outfits"
              figure={
                outfits.length > 0
                  ? count(outfits.length, "outfit")
                  : "No outfits yet"
              }
              detail={
                over
                  ? undefined
                  : outfits.length === 0
                    ? "Plan what to wear"
                    : piecesToPack > 0
                      ? `${count(piecesToPack, "piece")} still to pack`
                      : "Every piece is packed"
              }
            />
            <AreaRow
              href={routes.packing(spaceKey, tripId)}
              icon={AREA_ICONS.packing}
              tint={AREA_TINTS.packing}
              title="Packing"
              figure={
                packing.total === 0
                  ? "No list yet"
                  : packing.done
                    ? goingHome
                      ? "All packed to go home"
                      : "All packed"
                    : `${packing.packed} of ${packing.total} packed${goingHome ? " to go home" : ""}`
              }
              detail={
                over
                  ? undefined
                  : packing.total === 0
                    ? "List what to bring"
                    : (whatIsLeft(toBring) ?? undefined)
              }
              progress={
                packing.total > 0 ? packing.packed / packing.total : undefined
              }
            />
            {!over && <PetsAreaRow spaceKey={spaceKey} tripId={tripId} />}
            {!over && (
              <PeopleRow
                href={routes.coming(spaceKey, tripId)}
                people={people}
              />
            )}
          </ul>
        </nav>
        {trip.notes && (
          <p className="card as-typed whitespace-pre-line p-4 text-muted-foreground">
            {trip.notes}
          </p>
        )}
      </div>

      {showDays && (
        <div className="lg:col-start-1 2xl:col-start-2 2xl:row-start-1">
          <DayRows
            days={days}
            people={people}
            spaceKey={spaceKey}
            tripId={tripId}
          />
        </div>
      )}

      <section
        aria-labelledby="overview-todos"
        className={`space-y-3 lg:col-start-2 lg:row-start-1 ${
          showDays ? "lg:row-span-2 2xl:col-start-3 2xl:row-span-1" : ""
        }`}
      >
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="overview-todos" className="font-display text-xl">
            To sort out
          </h2>
          <Link
            href={routes.todos(spaceKey, tripId)}
            className="text-sm font-medium underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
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
        ) : todos.length > 0 ? (
          <p className="card p-5 text-muted-foreground">
            Everything is sorted.
          </p>
        ) : (
          <div className="card">
            <Empty icon={ListChecks} title="No to-dos yet">
              Bookings, errands, who waters the plants. Type one above.
            </Empty>
          </div>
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
