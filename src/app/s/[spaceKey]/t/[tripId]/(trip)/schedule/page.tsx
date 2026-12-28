import { CalendarDays, List, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Empty } from "@/components/empty";
import { QuickAdd } from "@/components/quick-add";
import { SegmentedLinks } from "@/components/segmented-links";
import { quickAddActivity } from "@/features/itinerary/actions";
import { buildItinerary } from "@/features/itinerary/days";
import { listActivities } from "@/features/itinerary/queries";
import { buildOutfitViews, getOutfitLinks } from "@/features/outfits/queries";
import { listPackingItems } from "@/features/packing/queries";
import { Calendar, type Lane } from "@/features/schedule/calendar";
import { DayStrip } from "@/features/schedule/day-strip";
import {
  daysShown,
  hoursShown,
  isView,
  layOutDay,
  VIEW_VALUES,
  VIEWS,
  type View,
} from "@/features/schedule/layout";
import { listPeople } from "@/features/spaces/queries";
import { getPlanTimings } from "@/features/travel/queries";
import { getTrip } from "@/features/trips/queries";
import { formatMonthDay, formatShortDay, formatWeekday } from "@/lib/dates";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Calendar" };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export default async function SchedulePage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{ view?: string; from?: string; who?: string }>;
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
  const view: View = isView(query.view) ? query.view : "3days";
  const from = query.from && DAY.test(query.from) ? query.from : allDays[0];
  const shown = daysShown(view, from, allDays);
  const inTrip = new Set(
    allDays.filter((day) => trip.start_date <= day && day <= trip.end_date),
  );

  const base = routes.schedule(spaceKey, tripId);
  const link = (next: { view?: View; from?: string; who?: string | null }) => {
    const to = { view, from, who: query.who ?? null, ...next };
    const search = new URLSearchParams();
    if (to.view !== "3days") search.set("view", to.view);
    if (to.from !== allDays[0] && to.view !== "trip") {
      search.set("from", to.from);
    }
    if (to.who) search.set("who", to.who);
    const text = search.toString();
    return text ? `${base}?${text}` : base;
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
  const only = everyLane.find((lane) => lane.key === query.who);
  const lanes: Lane[] = (only ? [only] : everyLane).map((lane) => ({
    ...lane,
    href: link({ who: only ? null : lane.key }),
  }));

  const wornFor = new Map<string, string[]>();
  for (const { activity_id, outfit_id } of links.activities) {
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
  const first = shown[0];
  const last = shown[shown.length - 1];

  return (
    <div data-wide className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <SegmentedLinks
          label="Plan view"
          current="calendar"
          options={[
            {
              value: "list",
              label: "List",
              href: routes.trip(spaceKey, tripId),
              icon: List,
            },
            {
              value: "calendar",
              label: "Calendar",
              href: base,
              icon: CalendarDays,
            },
          ]}
        />
        <SegmentedLinks
          label="How many days to show"
          current={view}
          options={VIEW_VALUES.map((value) => ({
            value,
            label: VIEWS[value].label,
            href: link({ view: value }),
          }))}
        />
      </div>

      <div className="flex items-center justify-between gap-3">
        <DayStrip
          days={allDays.map((day) => ({
            day,
            weekday: formatShortDay(day).slice(0, 3),
            date: Number(day.slice(8)),
            href: link({ from: day, view: view === "trip" ? "day" : view }),
            shown: shown.includes(day),
            inTrip: inTrip.has(day),
          }))}
        />
        {only && (
          <Link
            href={link({ who: null })}
            replace
            scroll={false}
            className="chip chip-on shrink-0"
          >
            <span className="as-typed">{only.label}</span> only
            <X className="size-3.5" aria-label="Show everyone" />
          </Link>
        )}
      </div>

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
            Dinner at 7, a ski lesson, the train home. Type one below and it
            lands on the calendar at its time.
          </Empty>
          <QuickAdd
            onAdd={quickAddActivity.bind(null, spaceKey, tripId, first)}
            label={`Add a plan for ${formatWeekday(first)}, ${formatMonthDay(first)}`}
            placeholder="Dinner 7pm, or “sushi?” for a maybe"
          />
        </div>
      )}

      <Calendar
        days={days}
        hours={hours}
        inTrip={inTrip}
        dayHref={(day) => link({ view: "day", from: day })}
        lanes={lanes}
        outfits={new Map(outfits.map((outfit) => [outfit.id, outfit]))}
        wornFor={wornFor}
        people={people}
        spaceKey={spaceKey}
        tripId={tripId}
        tripMode={trip.travel_mode}
        roomy={shown.length === 1}
      />

      {view === "day" && !empty && (
        <div className="max-w-2xl">
          <QuickAdd
            onAdd={quickAddActivity.bind(null, spaceKey, tripId, first)}
            label={`Add a plan for ${formatWeekday(first)}, ${formatMonthDay(first)}`}
            placeholder="Add another… “Dinner 7pm”"
          />
        </div>
      )}
    </div>
  );
}
