"use client";

import { MapPin as PinIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { type ComponentProps, useCallback, useMemo, useState } from "react";
import { useNow } from "@/components/use-now";
import { AddAnything } from "@/features/add-plan/add-anything";
import { useStartAdding } from "@/features/add-plan/adding";
import { type Look, type Stop, stopNow } from "@/features/board/stops";
import { shortFactOf } from "@/features/days/moments";
import { stampOf } from "@/features/itinerary/over";
import { Countdown } from "@/features/navigation/countdown";
import { besideDay, TitleStrip } from "@/features/navigation/title-strip";
import { keepPlace, keptIn, useKept } from "@/features/navigation/trip-place";
import { TripTools } from "@/features/navigation/trip-tools";
import {
  type Days as DaysShown,
  homePlace,
  nearestLevel,
  readDay,
  readDays,
  tripHref,
} from "@/features/navigation/trip-views";
import { type DayFacts, whereInDay } from "@/features/now/where";
import { useIsTakenOver } from "@/features/offline/asked-day";
import { PhotoInstead } from "@/features/photos/own-photos";
import { useOpenPlan } from "@/features/plan-panel/panel-host";
import type { SunTimes } from "@/features/sky/sun";
import type { Stamp as ClockStamp } from "@/lib/clock";
import type { Trip } from "@/lib/database.types";
import {
  formatDays,
  formatMonthDay,
  formatTime,
  formatWeekday,
} from "@/lib/dates";
import { cn } from "@/lib/utils";
import { routeOf } from "./journey";
import type { MapTraveller } from "./load-map";
import { stampAt } from "./look-of-pins";
import { MapStage } from "./map-stage";
import { PlacesPanel, type PlacesRow } from "./places-panel";
import { onWorld, type Spot } from "./project";
import { type Halt, joinDays, type MapDay } from "./track";
import styles from "./trip-map.module.css";
import { useRoads } from "./use-roads";

const spotsOf = (halts: Halt[]): Spot[] =>
  halts.flatMap(({ point }) => (point ? [onWorld(point)] : []));

/**
 * What the whole trip opens on: where they are going. Home, and the airport
 * they leave from, would make a dot of all the rest, so those are only shown
 * when they are near.
 */
function tripSpots(days: MapDay[]): { on: Spot[]; also: Spot[] } {
  const halts = days.flatMap((day) => day.halts);
  const isAway = ({ base, stop }: Halt) =>
    stop ? stop.plan.category !== "travel" : base?.kind !== "home";
  const away = halts.filter(isAway);
  const maybes = days.flatMap((day) => day.maybes);
  return {
    on: spotsOf([...away, ...maybes]),
    also: spotsOf(halts.filter((halt) => !isAway(halt))),
  };
}

/** Each plan once: a stay can be missing its place on two days. */
const onlyOnce = (stops: Stop[]) => [
  ...new Map(stops.map((stop) => [stop.plan.id, stop])).values(),
];

const whenOf = ({ day, time }: Stop) =>
  [
    `${formatWeekday(day).slice(0, 3)}, ${formatMonthDay(day)}`,
    time && formatTime(time),
  ]
    .filter(Boolean)
    .join(", ");

/** Why a plan is not on the map yet. */
function reasonOf({ plan }: Stop): string {
  if (!plan.location) return "No place yet";
  return plan.located_as === null
    ? "Looking up its address"
    : "Address not found";
}

/**
 * The trip on a real map, one day or all of it. It is drawn from what the
 * page already has, so going from one day to the next asks nobody anything.
 */
export function TripMap({
  spaceKey,
  trip,
  menu,
  travellers,
  looks,
  roads,
  suns,
  timings,
  asks,
  nowOnServer,
}: {
  spaceKey: string;
  trip: Trip;
  menu: ComponentProps<typeof TitleStrip>["menu"];
  /** At least one. */
  travellers: MapTraveller[];
  looks: Record<string, Look>;
  /** The shapes of the roads that are known. */
  roads: Record<string, string>;
  suns: Record<string, SunTimes>;
  timings: DayFacts["timings"];
  /** What the address said when this was drawn, as text. */
  asks: { days?: string; day?: string };
  nowOnServer: ClockStamp | null;
}) {
  const now = useNow(nowOnServer);
  const today = now?.today ?? null;
  const kept = useKept(trip.id).who;
  const who = travellers.find(({ id }) => id === kept) ?? travellers[0];
  const { days, plans } = who;

  const address = useSearchParams();
  // One saved copy stands in for every day, so the first drawing goes by what
  // it was drawn for, and the address has the last word.
  const search = useIsTakenOver() ? Object.fromEntries(address) : asks;
  const home = homePlace(trip, today, "map");
  const shown = nearestLevel("map", readDays(search.days) ?? home.days);
  const asked = readDay(search.day) ?? home.day;
  const isTrip = shown === "all";
  const at = Math.max(
    0,
    days.findIndex(({ day }) => day === asked),
  );
  const { day } = days[at];

  const go = (to: { days: DaysShown; day?: string }) => {
    const place = { look: "map", ...to } as const;
    keepPlace(trip.id, place);
    window.history.replaceState(null, "", tripHref(spaceKey, trip.id, place));
  };

  const shapes = useRoads(spaceKey, trip.id, roads, days);
  const track = useMemo(
    () => (isTrip ? joinDays(days) : days[at]),
    [isTrip, days, at],
  );
  const route = useMemo(() => routeOf(track, shapes), [track, shapes]);
  const { ideas, missing } = useMemo(() => {
    const seen = isTrip ? days : [days[at]];
    return {
      ideas: seen.flatMap(({ maybes }) => maybes),
      missing: onlyOnce(seen.flatMap((one) => one.missing)),
    };
  }, [isTrip, days, at]);
  const { halts } = track;

  const frame = useMemo(() => {
    const own = isTrip ? [] : spotsOf([...days[at].halts, ...days[at].maybes]);
    return own.length > 0 ? { on: own, also: [] } : tripSpots(days);
  }, [isTrip, days, at]);

  /** Where they are now, or else at the start of what is shown. */
  const opensAt = useMemo(() => {
    const stops = halts.flatMap(({ stop }) => stop ?? []);
    const where =
      now && whereInDay({ trip, plans, timings, now: stampOf(now) });
    const current = stopNow(stops, where, now);
    const isToday = !asked || asked === now?.today;
    const here = halts.findIndex(({ stop }) => stop && stop === current);
    if (here !== -1 && isToday) return here;
    if (!isTrip || !asked) return 0;
    const from = halts.findIndex((halt) => halt.day >= asked);
    return from === -1 ? Math.max(0, halts.length - 1) : from;
  }, [halts, now, trip, plans, timings, asked, isTrip]);

  const towns = useMemo(
    () => new Map(days.map((one) => [one.day, one.town])),
    [days],
  );
  const townOn = useCallback((one: string) => towns.get(one) ?? null, [towns]);
  const onDay = useCallback(
    (to: string) => {
      if (isTrip) keepPlace(trip.id, { look: "map", days: "all", day: to });
    },
    [isTrip, trip.id],
  );

  // ---- The two lists ----

  const openPlan = useOpenPlan();
  const startAdding = useStartAdding();
  const [isListing, setIsListing] = useState(false);
  const [same, setSame] = useState<string[]>([]);

  const rowOf = (stop: Stop, fact: string): PlacesRow => ({
    id: stop.plan.id,
    name: stop.name,
    fact,
    picture: <Stamp stop={stop} who={who} />,
  });
  const sameStops = onlyOnce(
    halts.flatMap(({ stop }) =>
      stop && same.includes(stop.plan.id) ? [stop] : [],
    ),
  );

  const hasPlans = plans.length > 0;
  const hasMissing = missing.length > 0;
  const add = (
    <NoteButton onClick={() => startAdding(isTrip ? {} : { day })}>
      Add a plan
    </NoteButton>
  );
  const empty = !hasPlans ? (
    <>
      <Note title="No plans yet">Each plan with a place gets a pin here.</Note>
      {add}
    </>
  ) : hasMissing ? (
    <>
      <Note
        title={
          isTrip ? "No places yet" : `No places on ${formatWeekday(day)} yet`
        }
      >
        Say where a plan is, and it gets a pin.
      </Note>
      <NoteButton onClick={() => setIsListing(true)}>Add places</NoteButton>
    </>
  ) : (
    <>
      <Note
        title={
          isTrip ? "No plans yet" : `No plans on ${formatWeekday(day)} yet`
        }
      >
        Each plan with a place gets a pin here.
      </Note>
      {add}
    </>
  );

  // ---- The strip on top ----

  const countdown = (
    <Countdown
      start={trip.start_date}
      end={trip.end_date}
      nowOnServer={nowOnServer}
    />
  );
  const tools = (
    <TripTools spaceKey={spaceKey} tripId={trip.id} look="map" days={shown} />
  );
  const shared = {
    menu,
    zoom: {
      spaceKey,
      trip,
      look: "map",
      days: shown,
      onPick: (to: DaysShown) =>
        go({ days: to, day: keptIn(trip.id).day ?? asked }),
    },
  } as const;
  const before = days[at - 1]?.day;
  const after = days[at + 1]?.day;

  return (
    <>
      <MapStage
        view={`${who.id} ${isTrip ? "all" : day}`}
        label={
          isTrip
            ? `Map of ${trip.name}`
            : `Map of ${formatWeekday(day)}, ${formatMonthDay(day)}`
        }
        route={route}
        ideas={ideas}
        frameOn={frame.on}
        frameAlso={frame.also}
        opensAt={opensAt}
        isTrip={isTrip}
        who={who}
        looks={looks}
        suns={suns}
        now={now}
        townOn={townOn}
        chips={
          hasMissing && (
            <button
              type="button"
              aria-haspopup="dialog"
              className={cn("press", styles.chip)}
              data-missing
              onClick={() => setIsListing(true)}
            >
              <PinIcon className="size-4" aria-hidden />
              {missing.length} without a place
            </button>
          )
        }
        empty={empty}
        onSame={setSame}
        onDay={onDay}
      />

      {isTrip ? (
        <TitleStrip
          {...shared}
          view={tools}
          title={trip.name}
          onlyPhone
          below={
            <>
              <span className="as-typed min-w-0 truncate">
                {formatDays(trip.start_date, trip.end_date)}
              </span>
              <span aria-hidden>·</span>
              {countdown}
            </>
          }
          beside={countdown}
          add={<AddAnything page="trip" />}
        />
      ) : (
        <TitleStrip
          {...shared}
          tools={tools}
          title={
            <>
              <span className="max-[429px]:text-xl max-[389px]:hidden">
                {formatWeekday(day)}
              </span>
              <span className="min-[390px]:hidden">
                {formatWeekday(day).slice(0, 3)}
              </span>
            </>
          }
          letters={formatWeekday(day).length}
          below={
            <span className="as-typed min-w-0 truncate">
              {shortFactOf(day, now?.today)}
            </span>
          }
          beside={countdown}
          turn={{
            before: before
              ? {
                  ...besideDay("before", before),
                  onPick: () => go({ days: 1, day: before }),
                }
              : undefined,
            after: after
              ? {
                  ...besideDay("after", after),
                  onPick: () => go({ days: 1, day: after }),
                }
              : undefined,
          }}
          add={<AddAnything page="trip" day={day} />}
        />
      )}

      <PlacesPanel
        label="Plans without a place"
        title="Not on the map yet"
        fact="Say where a plan is, and it gets a pin."
        rows={missing.map((stop) =>
          rowOf(stop, `${reasonOf(stop)} · ${whenOf(stop)}`),
        )}
        isOpen={isListing && hasMissing}
        onPick={(id) => {
          setIsListing(false);
          openPlan(id, "place");
        }}
        onClose={() => setIsListing(false)}
      />
      <PlacesPanel
        label="Plans at this place"
        title={`${sameStops.length} plans here`}
        rows={sameStops.map((stop) => rowOf(stop, whenOf(stop)))}
        isOpen={sameStops.length > 0}
        onPick={(id) => {
          setSame([]);
          openPlan(id);
        }}
        onClose={() => setSame([])}
      />
    </>
  );
}

function Stamp({ stop, who }: { stop: Stop; who: MapTraveller }) {
  const image = stampAt({ stop, base: null }, who.plans);
  return (
    <PhotoInstead planId={stop.plan.id} className={cn(styles.stamp, "size-11")}>
      {/* biome-ignore lint/performance/noImgElement: a small picture that is already the right size */}
      <img
        src={image.src}
        width={image.width}
        height={image.height}
        alt=""
        className="max-h-11 w-auto max-w-11 object-contain"
      />
    </PhotoInstead>
  );
}

function Note({ title, children }: { title: string; children: string }) {
  return (
    <p className="min-w-0 flex-1 text-sm text-muted-foreground">
      <span className="block font-bold text-foreground">{title}</span>
      {children}
    </p>
  );
}

function NoteButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      className="press h-11 shrink-0 cursor-pointer rounded-[15px] bg-[#302c7c] px-4 text-[15px] font-bold text-white"
      onClick={onClick}
    >
      {children}
    </button>
  );
}
