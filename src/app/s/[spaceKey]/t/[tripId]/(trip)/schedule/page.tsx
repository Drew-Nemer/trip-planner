import { CalendarDays, UserRound } from "lucide-react";
import type { Metadata } from "next";
import { Empty } from "@/components/empty";
import { QuickAdd } from "@/components/quick-add";
import { AddAnything } from "@/features/add-plan/add-anything";
import { quickAddActivity } from "@/features/itinerary/actions";
import { buildItinerary } from "@/features/itinerary/days";
import { listActivities } from "@/features/itinerary/queries";
import { TitleBar } from "@/features/navigation/title-bar";
import { TripTools } from "@/features/navigation/trip-tools";
import {
  firstShown,
  readDay,
  readDays,
  tripHref,
} from "@/features/navigation/trip-views";
import { buildOutfitViews, getOutfitLinks } from "@/features/outfits/queries";
import { listPackingItems } from "@/features/packing/queries";
import { PlanPanels } from "@/features/plan-panel/plan-panels";
import { Calendar, type Lane } from "@/features/schedule/calendar";
import { KeepBox } from "@/features/schedule/keep-box";
import { daysShown, hoursShown, layOutDay } from "@/features/schedule/layout";
import { OutfitsLayer, ViewLayer } from "@/features/schedule/view-button";
import { listPeople } from "@/features/spaces/queries";
import { getPlanTimings } from "@/features/travel/queries";
import { getTrip } from "@/features/trips/queries";
import { wornAt } from "@/features/who-goes/who-goes";
import {
  addDays,
  formatDays,
  formatMonthDay,
  formatWeekday,
} from "@/lib/dates";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Calendar" };

export default async function SchedulePage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{
    days?: string;
    day?: string;
    /** What older links say instead of `days` and `day`. */
    view?: string;
    from?: string;
    who?: string;
    outfits?: string;
  }>;
}) {
  const { spaceKey, tripId } = await params;
  const query = await searchParams;
  const [trip, activities, links, packingItems, people, timings] =
    await Promise.all([
      getTrip(spaceKey, tripId),
      listActivities(spaceKey, tripId),
      getOutfitLinks(spaceKey, tripId),
      listPackingItems(spaceKey, tripId),
      listPeople(spaceKey),
      getPlanTimings(spaceKey, tripId),
    ]);

  // Every day of the trip, and any day either side with something on it.
  const allDays = buildItinerary(trip, activities).map(({ day }) => day);
  // Without a day it opens on the trip's first one, even when something is
  // planned for the days before it, which the arrows still reach.
  const opening = allDays.includes(trip.start_date)
    ? trip.start_date
    : allDays[0];
  const lastDay = allDays[allDays.length - 1];
  const span = readDays(query.days, query.view) ?? 3;
  const day = readDay(query.day ?? query.from) ?? opening;
  const from = firstShown(day, span, allDays[0], lastDay);
  const shown = daysShown(span, from, allDays);
  const inTrip = new Set(
    allDays.filter((day) => trip.start_date <= day && day <= trip.end_date),
  );

  // Outfits sit beside the plans unless they are switched off.
  const showOutfits = query.outfits !== "off";

  const link = (next: {
    day?: string;
    who?: string | null;
    outfits?: boolean;
  }) => {
    const to = { day, who: query.who, outfits: showOutfits, ...next };
    const search = new URLSearchParams({ days: String(span) });
    if (to.day !== opening) search.set("day", to.day);
    if (to.who && to.outfits) search.set("who", to.who);
    if (!to.outfits) search.set("outfits", "off");
    return `${routes.schedule(spaceKey, tripId)}?${search}`;
  };

  const outfits = buildOutfitViews(links, packingItems, activities);
  const nobodys = outfits.some(
    (outfit) => !people.some((person) => person.id === outfit.person_id),
  );
  const everyLane: Omit<Lane, "href">[] = [
    ...people.map((person) => ({
      key: person.id,
      label: person.name,
      person,
      offers: true,
    })),
    ...(nobodys || people.length === 0
      ? [
          {
            key: "anyone",
            label: people.length === 0 ? "Outfit" : "Anyone",
            person: null,
            offers: people.length === 0,
          },
        ]
      : []),
  ];
  const only = showOutfits
    ? everyLane.find((lane) => lane.key === query.who)
    : undefined;
  const lanes: Lane[] = showOutfits
    ? (only ? [only] : everyLane).map((lane) => ({
        ...lane,
        href: link({ who: only ? null : lane.key }),
      }))
    : [];

  // The arrows move by as many days as are on screen, and stop at the
  // trip's first and last day.
  const first = shown[0];
  const last = shown[shown.length - 1];
  const earlier =
    span !== "all" && first > allDays[0]
      ? link({ day: firstShown(addDays(first, -span), span, allDays[0], last) })
      : null;
  const later =
    span !== "all" && last < lastDay ? link({ day: addDays(last, 1) }) : null;

  const planById = new Map(activities.map((plan) => [plan.id, plan]));
  const outfitById = new Map(outfits.map((outfit) => [outfit.id, outfit]));
  const isWorn = wornAt(people);
  const wornFor = new Map<string, string[]>();
  for (const { activity_id, outfit_id } of links.activities) {
    const plan = planById.get(activity_id);
    if (!plan || !isWorn(plan, outfitById.get(outfit_id))) continue;
    wornFor.set(activity_id, [...(wornFor.get(activity_id) ?? []), outfit_id]);
  }

  const days = shown.map((day) =>
    layOutDay(day, activities, (id) => timings.get(id)?.leaveBy ?? null),
  );
  const hours = hoursShown(
    days.flatMap(({ timed }) =>
      timed.map((block) => ({
        start: block.leaveAt ?? block.start,
        end: block.end,
      })),
    ),
  );
  const empty = days.every(
    ({ timed, anyTime }) => timed.length === 0 && anyTime.length === 0,
  );
  // A day view names its day; wider views say what they span.
  const beside = (step: 1 | -1) => {
    const next = allDays[allDays.indexOf(first) + step];
    return next ? { day: next, href: link({ day: next }) } : undefined;
  };
  const oneDay =
    span === 1
      ? { day: first, earlier: beside(-1), later: beside(1) }
      : undefined;
  // Several days go by their dates, and turn by as many as are on screen.
  const someDays =
    span === 1 || span === "all"
      ? undefined
      : {
          name: formatDays(first, last),
          before: earlier
            ? { label: "Earlier days", href: earlier }
            : undefined,
          after: later ? { label: "Later days", href: later } : undefined,
        };

  return (
    <PlanPanels spaceKey={spaceKey} tripId={tripId}>
      <div data-wide className="space-y-4">
        <TitleBar
          spaceKey={spaceKey}
          tripId={tripId}
          days={oneDay}
          one={someDays}
          tools={
            <TripTools
              spaceKey={spaceKey}
              tripId={tripId}
              look="calendar"
              days={3}
            >
              {only && (
                <ViewLayer
                  icon={<UserRound aria-hidden />}
                  label={`Only ${only.label}`}
                  on
                  href={link({ who: null })}
                />
              )}
              <OutfitsLayer
                on={showOutfits}
                href={link({ outfits: !showOutfits })}
              />
            </TripTools>
          }
          zoom={{ look: "calendar", days: span }}
          add={
            <AddAnything
              page="trip"
              day={shown.length === 1 ? first : undefined}
            />
          }
        />
        <p className="sr-only" aria-live="polite">
          Showing{" "}
          {first === last
            ? `${formatWeekday(first)}, ${formatMonthDay(first)}`
            : `${formatMonthDay(first)} to ${formatMonthDay(last)}`}
        </p>

        {empty && (
          <div className="max-w-2xl">
            <Empty
              icon={CalendarDays}
              title={
                activities.length === 0
                  ? "No plans yet"
                  : `No plans on ${first === last ? "this day" : "these days"} yet`
              }
            >
              Dinner at 7, a ski lesson, the train home. Pick an hour to put one
              there, or type it here with its time.
            </Empty>
          </div>
        )}
        {/* Only while there is nothing yet: from then on the title strip's
            button adds to the day on screen, and so does a free hour. */}
        <KeepBox key={`${span} ${from}`} wanted={empty}>
          <div className="max-w-2xl">
            <QuickAdd
              onAdd={quickAddActivity.bind(null, spaceKey, tripId, first)}
              label={`Add a plan for ${formatWeekday(first)}, ${formatMonthDay(first)}`}
              placeholder={`${formatWeekday(first)}: dinner 7pm`}
            />
          </div>
        </KeepBox>

        <Calendar
          days={days}
          hours={hours}
          inTrip={inTrip}
          dayHref={(to) =>
            tripHref(spaceKey, tripId, {
              look: "calendar",
              days: 1,
              day: to,
              outfits: showOutfits ? undefined : "off",
            })
          }
          lanes={lanes}
          outfits={outfitById}
          wornFor={wornFor}
          people={people}
          spaceKey={spaceKey}
          tripId={tripId}
          tripMode={trip.travel_mode}
          roomy={shown.length === 1}
        />
      </div>
    </PlanPanels>
  );
}
