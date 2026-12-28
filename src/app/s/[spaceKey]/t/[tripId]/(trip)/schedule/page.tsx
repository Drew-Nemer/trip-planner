import { CalendarDays, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Empty } from "@/components/empty";
import { QuickAdd } from "@/components/quick-add";
import { quickAddActivity } from "@/features/itinerary/actions";
import { AddPlan } from "@/features/itinerary/add-plan";
import { buildItinerary } from "@/features/itinerary/days";
import { listActivities } from "@/features/itinerary/queries";
import { TitleBar } from "@/features/navigation/title-bar";
import { buildOutfitViews, getOutfitLinks } from "@/features/outfits/queries";
import { listPackingItems } from "@/features/packing/queries";
import { PlanPanels } from "@/features/plan-panel/plan-panels";
import { Calendar, type Lane } from "@/features/schedule/calendar";
import { DayStrip } from "@/features/schedule/day-strip";
import { KeepBox } from "@/features/schedule/keep-box";
import {
  daysShown,
  hoursShown,
  isView,
  layOutDay,
  VIEWS,
  type View,
} from "@/features/schedule/layout";
import { CalendarToolbar, PlanViewSwitch } from "@/features/schedule/toolbar";
import { listPeople } from "@/features/spaces/queries";
import { getPlanTimings } from "@/features/travel/queries";
import { getTrip } from "@/features/trips/queries";
import {
  addDays,
  formatMonthDay,
  formatShortDay,
  formatWeekday,
} from "@/lib/dates";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Calendar" };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export default async function SchedulePage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{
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
  const view: View = isView(query.view) ? query.view : "3days";
  // It opens on the trip's first day, even when something is planned for
  // the days before it, which the arrows and the day strip still reach.
  const opening = allDays.includes(trip.start_date)
    ? trip.start_date
    : allDays[0];
  const from = query.from && DAY.test(query.from) ? query.from : opening;
  const shown = daysShown(view, from, allDays);
  const inTrip = new Set(
    allDays.filter((day) => trip.start_date <= day && day <= trip.end_date),
  );

  // Outfits sit beside the plans unless they are switched off.
  const showOutfits = query.outfits !== "off";

  const base = routes.schedule(spaceKey, tripId);
  const link = (next: {
    view?: View;
    from?: string;
    who?: string | null;
    outfits?: boolean;
  }) => {
    const to = {
      view,
      from,
      who: query.who ?? null,
      outfits: showOutfits,
      ...next,
    };
    const search = new URLSearchParams();
    if (to.view !== "3days") search.set("view", to.view);
    if (to.from !== opening && to.view !== "trip") {
      search.set("from", to.from);
    }
    if (to.who && to.outfits) search.set("who", to.who);
    if (!to.outfits) search.set("outfits", "off");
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
  const step = VIEWS[view].days;
  const lastDay = allDays[allDays.length - 1];
  const before = step === null ? from : addDays(from, -step);
  const after = step === null ? from : addDays(from, step);
  const earlier =
    step !== null && from > allDays[0]
      ? link({ from: before < allDays[0] ? allDays[0] : before })
      : null;
  const later =
    step !== null && after <= lastDay ? link({ from: after }) : null;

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
  const beside = (step: 1 | -1) => {
    const day = allDays[allDays.indexOf(first) + step];
    return day ? { day, href: link({ from: day }) } : undefined;
  };
  const oneDay =
    view === "day"
      ? { day: first, earlier: beside(-1), later: beside(1) }
      : undefined;
  // A row of the trip's days, unless they are all on screen already or, for
  // one day of a short trip, all in the title strip.
  const dayStrip =
    !allDays.every((day) => shown.includes(day)) &&
    !(oneDay && allDays.length <= 3);
  const arrows = !oneDay && (earlier || later);

  return (
    <PlanPanels spaceKey={spaceKey} tripId={tripId}>
      <div data-wide className="space-y-4">
        <TitleBar
          spaceKey={spaceKey}
          tripId={tripId}
          title="Plan"
          days={oneDay}
          tools={
            <PlanViewSwitch
              current={view}
              listHref={`${routes.trip(spaceKey, tripId)}${showOutfits ? "" : "?outfits=off"}`}
              boardHref={routes.board(spaceKey, tripId)}
              viewHref={(value) => link({ view: value })}
              outfits={{
                on: showOutfits,
                href: link({ outfits: !showOutfits }),
              }}
            />
          }
          add={
            <AddPlan
              spaceKey={spaceKey}
              tripId={tripId}
              day={shown.length === 1 ? first : undefined}
            />
          }
        />
        {(dayStrip || arrows || only) && (
          <CalendarToolbar
            earlier={oneDay ? null : earlier}
            later={oneDay ? null : later}
          >
            {/* Where there is room; a phone has the arrows, or the strip's days. */}
            {dayStrip && (
              <div className="hidden min-w-0 flex-1 sm:block">
                <DayStrip
                  days={allDays.map((day) => ({
                    day,
                    weekday: formatShortDay(day).slice(0, 3),
                    date: Number(day.slice(8)),
                    href: link({
                      from: day,
                      view: view === "trip" ? "day" : view,
                    }),
                    shown: shown.includes(day),
                    inTrip: inTrip.has(day),
                  }))}
                />
              </div>
            )}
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
          </CalendarToolbar>
        )}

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
        <KeepBox key={`${view} ${from}`} wanted={empty}>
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
      </div>
    </PlanPanels>
  );
}
