"use client";

import {
  type CSSProperties,
  memo,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { DARK_SCENE, frost } from "@/components/kit/day";
import { useReducedMotion } from "@/components/kit/motion/use-reduced-motion";
import { useNow } from "@/components/use-now";
import { AddAnything } from "@/features/add-plan/add-anything";
import {
  BASE_CLOTHES,
  isOver,
  type Look,
  leftToPack,
} from "@/features/board/stops";
import { useCanOffer } from "@/features/here/choice";
import { type FoundFacts, wantsHere } from "@/features/here/found";
import { useHere } from "@/features/here/use-here";
import { stampOf } from "@/features/itinerary/over";
import { sayReached } from "@/features/leaving/kept-taps";
import type { Said } from "@/features/leaving/steps";
import type { Reach } from "@/features/leaving/taps";
import { Countdown } from "@/features/navigation/countdown";
import { besideDay, TitleStrip } from "@/features/navigation/title-strip";
import type { MenuProps } from "@/features/navigation/trip-menus";
import { keepPlace, useKept } from "@/features/navigation/trip-place";
import { TripTools } from "@/features/navigation/trip-tools";
import type { Days as DaysShown } from "@/features/navigation/trip-views";
import { whereInDay } from "@/features/now/where";
import { useIsTakenOver } from "@/features/offline/asked-day";
import { withTicks } from "@/features/offline/ticks";
import { useTicks } from "@/features/offline/use-ticks";
import { OutfitFigure } from "@/features/outfits/outfit-figure";
import { Nobody } from "@/features/outfits/room/nobody";
import type { Leg } from "@/features/packing/leg";
import type { Land } from "@/features/pictures/lands";
import { lightAt, sceneFiles } from "@/features/pictures/scene-files";
import { SceneryChoice } from "@/features/scenery/scenery-choice";
import type { PickScenery } from "@/features/scenery/use-lands";
import type { Figure } from "@/features/spaces/avatar";
import type { PlanTiming } from "@/features/travel/timing";
import { weatherSoon } from "@/features/weather/soon";
import type { Stamp } from "@/lib/clock";
import type { Activity, PackingItem, Todo, Trip } from "@/lib/database.types";
import {
  daysBetween,
  formatDays,
  formatMonthDay,
  formatWeekday,
} from "@/lib/dates";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import {
  DayPage,
  isUndressed,
  outfitOn,
  showsTonight,
  standsFor,
} from "./day-page";
import { DayPath, drawPath } from "./day-path";
import styles from "./days.module.css";
import {
  DAY,
  indexAt,
  type PathPoint,
  pathThrough,
  shapeOf,
  shareDown,
  standsOn,
  TALL,
} from "./land";
import {
  type Clock,
  type Front,
  factOf,
  frontOf,
  leadOf,
  momentOf,
  rowOf,
  shortFactOf,
  type TripDay,
} from "./moments";
import { type LeavingNeed, needsOf } from "./needs";
import { NeedsPile } from "./needs-pile";
import { GROUND_OF } from "./places";
import { useDays } from "./use-days";
import { useDresser, type Wardrobe } from "./use-dresser";
import { useFound } from "./use-found";

/** One person's trip: what they go to, what they wear, what they pack. */
export type Traveller = {
  id: string;
  name: string | null;
  figure: Figure | undefined;
  days: TripDay[];
  /** The plans they go to. */
  plans: Activity[];
  /** What they pack, with whether it is in. */
  bag: {
    leg: Leg;
    things: Pick<PackingItem, "id" | "packed" | "packed_at" | "home_at">[];
  };
  links: { plan: string; outfits: string; packing: string };
};

/** What the page knows of all that may need them, for `needsOf`. */
export type Needing = {
  leavings: LeavingNeed[];
  /** What was said so far, such as "checked in", and when the page read that. */
  said: Said[];
  readAt: string;
  todos: Todo[];
  /** How many things there are to check before they go. */
  checks: number;
  hasPlace: boolean;
  /** Not waited for: the page is there before the weather is. */
  forecast: Promise<Parameters<typeof weatherSoon>[0]>;
};

/** Where she stands on a phone, with nobody and nothing beside her. */
const ALONE = 212;

/** Days further off than this are drawn once she comes nearer. */
const NEAR = 3;

/** From here on three days stand side by side. */
const SIDE_BY_SIDE = "(min-width: 900px)";
const useSideBySide = () =>
  useSyncExternalStore(
    (changed) => {
      const media = window.matchMedia(SIDE_BY_SIDE);
      media.addEventListener("change", changed);
      return () => media.removeEventListener("change", changed);
    },
    () => window.matchMedia(SIDE_BY_SIDE).matches,
    () => false,
  );

/** A phone on its side is too low for her and the closet's rail together. */
const TOO_LOW = "(max-height: 499px)";

/** Drawing clothes is slow work, not to be done again at each turn. */
const StillFigure = memo(OutfitFigure);

/** What a promise brings, or null for as long as it takes. */
function useArrived<Value>(promise: Promise<Value | null>): Value | null {
  const [value, setValue] = useState<Value | null>(null);
  useEffect(() => {
    let isWaiting = true;
    promise.then(
      (arrived) => isWaiting && setValue(arrived),
      () => {},
    );
    return () => {
      isWaiting = false;
    };
  }, [promise]);
  return value;
}

/** Far away she is smaller, though less than the path is, to stay readable. */
const sizeAt = (point: PathPoint) => 0.34 + 0.66 * Math.min(1, point.wide / 88);

/**
 * The trip one day at a time. Each day is a stretch of the same path: what
 * comes before the plan the day is about stands on one side of her, what
 * comes after it on the other. Sideways turns to the next day, and she walks
 * there along the path.
 */
export function Days({
  spaceKey,
  trip,
  travellers,
  places,
  onScenery,
  looks: looksOnPage,
  timings,
  nowOnServer,
  asked,
  knowsAsked,
  menu,
  late,
  needing,
  wardrobe,
  onZoom,
  onRest,
}: {
  spaceKey: string;
  trip: Trip;
  /** At least one. */
  travellers: Traveller[];
  /** Each part of the trip and its scenery, in order. */
  places: Land[];
  onScenery: PickScenery;
  looks: Record<string, Look>;
  timings: ReadonlyMap<string, PlanTiming>;
  nowOnServer: Stamp | null;
  /** The day to open on, if it is one of the trip's. */
  asked: string | undefined;
  /** False in the first drawing of a saved copy that is of another day. */
  knowsAsked: boolean;
  menu: MenuProps;
  /** What to do when they are behind, for the day it is today. */
  late: ReactNode;
  needing: Needing;
  wardrobe: Wardrobe;
  onZoom: (days: DaysShown) => void;
  /** Puts the day it came to rest on in the address. */
  onRest: (days: DaysShown, day: string) => void;
}) {
  const now = useNow(nowOnServer);
  const calm = useReducedMotion();
  const wide = useSideBySide();
  const kept = useKept(trip.id).who;
  const who = travellers.find(({ id }) => id === kept) ?? travellers[0];
  const { days, plans } = who;
  const count = days.length;

  const { dressed, withJust, dress, onLeave, onLeft } = useDresser(
    wardrobe,
    looksOnPage,
  );
  /** On a computer there is room for all of Outfits, so she leads there. */
  const inPlace = wide ? null : dressed;

  // As they are on this phone: with ticks the app has not heard of yet.
  const { ticks, tick } = useTicks(spaceKey);
  const looks = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(withJust(looksOnPage)).map(([id, look]) => [
          id,
          { ...look, bag: withTicks(look.bag, ticks, "out") },
        ]),
      ),
    [withJust, looksOnPage, ticks],
  );
  const bag = useMemo(() => {
    const things = withTicks(who.bag.things, ticks, who.bag.leg);
    return {
      packed: things.filter(({ packed }) => packed).length,
      total: things.length,
    };
  }, [who.bag, ticks]);

  /** Packs a thing, in its bag if that is clear. Gives back what undoes it. */
  const pack = (itemId: string) => {
    tick([itemId], true, "out");
    const { packingItems, bags } = wardrobe;
    const item = packingItems.find(({ id }) => id === itemId);
    const inBag = import("@/features/packing/into-sure-bag").then(
      ({ intoSureBag }) =>
        item ? intoSureBag(spaceKey, trip.id, { item, bags }) : null,
      () => null,
    );
    return () => {
      tick([itemId], false, "out");
      void inBag.then((takeOut) => takeOut?.());
    };
  };

  const opensOn = Math.max(
    0,
    days.findIndex(({ day }) => day === asked),
  );

  const facts = useMemo(
    () => ({ trip, plans, timings }),
    [trip, plans, timings],
  );
  const { said } = needing;
  const clock = useMemo(
    (): Clock =>
      now && { now, where: whereInDay({ ...facts, said, now: stampOf(now) }) },
    [now, facts, said],
  );
  const moments = useMemo(
    () => days.map((day) => momentOf(day, clock, facts)),
    [days, clock, facts],
  );

  /** Which plan she put in front on a day, and which one was there before. */
  const [picked, setPicked] = useState<
    Record<string, { id: string | null; lead: string | undefined }>
  >({});
  const rows = useMemo(
    () =>
      days.map((each, index) => {
        const hasBed = showsTonight(each, moments[index].over, now);
        return rowOf(hasBed ? each : { ...each, tonight: null });
      }),
    [days, moments, now],
  );
  // Once the day has moved on by itself, what she picked before is old.
  const fronts = useMemo(
    () =>
      days.map(({ day }, index): Front | null => {
        const lead = leadOf(day, moments[index], clock);
        const pick = picked[day]?.lead === lead?.id ? picked[day]?.id : null;
        const stop = rows[index].find(({ id }) => id === pick) ?? lead;
        return stop && frontOf(rows[index], stop, clock, facts);
      }),
    [days, moments, rows, picked, clock, facts],
  );
  const putInFront = (index: number, id: string | null) => {
    const { day } = days[index];
    const lead = leadOf(day, moments[index], clock)?.id;
    setPicked((before) => ({ ...before, [day]: { id, lead } }));
  };
  const daysAway = now && daysBetween(now.today, trip.start_date);

  const forecast = useArrived(needing.forecast);
  const onSay = useCallback(
    (reach: Reach) => sayReached(spaceKey, trip.id, reach),
    [spaceKey, trip.id],
  );
  const townOn = useCallback(
    (day: string) => places.find(({ to }) => day <= to)?.name ?? undefined,
    [places],
  );
  // Where this phone is stays in here: it is only compared, never kept.
  const findable = useMemo(
    (): FoundFacts | null =>
      clock && {
        plans,
        leavings: needing.leavings,
        said,
        now: stampOf(clock.now),
        where: clock.where,
        townOn,
      },
    [clock, plans, needing.leavings, said, townOn],
  );
  const here = useHere(
    useMemo(() => findable !== null && wantsHere(findable), [findable]),
  );
  useFound({ tripId: trip.id, here, facts: findable, onSay });
  const canOffer = useCanOffer();

  const needs = useMemo(() => {
    if (!clock) return [];
    const known = {
      ...needing,
      trip,
      now: clock.now,
      where: clock.where,
      who,
      looks,
      today:
        moments[days.findIndex(({ day }) => day === clock.now.today)] ?? null,
      leavingHref: (day: string) => routes.leaving(spaceKey, trip.id, { day }),
      townOn,
      weather: weatherSoon(forecast, stampOf(clock.now)),
      here,
      canLocate: canOffer && !wide,
    };
    return needsOf(known, !wide);
  }, [
    clock,
    needing,
    trip,
    who,
    looks,
    moments,
    days,
    spaceKey,
    townOn,
    forecast,
    here,
    canOffer,
    wide,
  ]);

  /** Which place each day is spent in. */
  const placeOf = useMemo(
    () =>
      days.map(({ day }) => {
        const at = places.findIndex(({ to }) => day <= to);
        return at === -1 ? places.length - 1 : at;
      }),
    [days, places],
  );
  // Counted, so the land is laid out anew when a plan passes, not every minute.
  const counted = JSON.stringify(
    moments.map(({ heading, before, after, over }, index) => ({
      heading: heading !== null,
      before: before.length,
      after: after.length + (showsTonight(days[index], over, now) ? 1 : 0),
      over,
    })),
  );
  const land = useMemo(() => {
    const shores = placeOf.map((at) => GROUND_OF[places[at].scene].shore);
    const shapes = (JSON.parse(counted) as Parameters<typeof shapeOf>[0][])
      .map((day, index) => shapeOf(day, shores[index]))
      .map((shape) => (wide ? shape : { ...shape, she: ALONE }));
    const path = pathThrough(shapes, shores);
    return {
      shapes,
      path,
      drawn: drawPath(path, shapes.length),
      stands: standsOn(path, shapes),
    };
  }, [counted, placeOf, places, wide]);

  const world = useRef<HTMLDivElement>(null);
  const figures = useRef<HTMLDivElement>(null);

  /** Moves what does not simply lie on the days: the far land, and her. */
  const move = useCallback(
    (at: number, column: number) => {
      const box = world.current;
      const her = figures.current;
      if (!box || !her) return;
      // Everything is measured before anything moves: measuring in between
      // would lay the page out again for each picture.
      const width = box.clientWidth;
      const tall = her.offsetHeight;
      const pictures = [
        ...box.querySelectorAll<HTMLElement>("[data-place]"),
      ].map((picture) => ({ picture, wide: picture.offsetWidth }));

      const shown = width / column;
      const middle = at + (shown - 1) / 2;
      for (const { picture, wide } of pictures) {
        const place = Number(picture.dataset.place);
        const first = placeOf.indexOf(place);
        const last = placeOf.lastIndexOf(place);
        // Slower than the path, and never past the picture's own edge.
        const turns = Math.max(1, last - first + 1 - shown + 1);
        const room = Math.max(0, wide - width);
        const step = Math.min(column / 3, room / turns);
        const gone = Math.max(0, Math.min(turns, at - first + 0.5));
        picture.style.transform = `translate3d(${(-step * gone).toFixed(1)}px, 0, 0)`;
        // The next place comes up while turning to its first day.
        const seen = place === 0 ? 1 : (middle - first + 0.75) * 2;
        picture.style.opacity = Math.max(0, Math.min(1, seen)).toFixed(2);
      }
      const walks = !calm && shown < 1.5;
      const { path, stands } = land;
      const leaves = Math.max(0, Math.min(count - 1, Math.floor(at)));
      const part = at - leaves;
      for (const figure of her.querySelectorAll<HTMLElement>("[data-day]")) {
        const day = Number(figure.dataset.day);
        const home = stands[day];
        const next = stands[leaves + 1];
        if (!walks || part < 0.004 || part > 0.996 || !next) {
          figure.style.transform = "";
          figure.style.opacity = "";
          continue;
        }
        // Only the one of the day she leaves and of the next one are seen.
        if (day !== leaves && day !== leaves + 1) {
          figure.style.opacity = "0";
          continue;
        }
        const from = stands[leaves];
        const point = path[indexAt(path, from.at + (next.at - from.at) * part)];
        const x = ((point.x - home.x) / DAY) * column;
        const y = ((point.y - home.y) / TALL) * tall;
        figure.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${sizeAt(point).toFixed(3)})`;
        // One look before the half way point and the next one after it.
        const shows = day === leaves ? part < 0.5 : part >= 0.5;
        figure.style.opacity = shows ? "1" : "0";
      }
    },
    [calm, count, land, placeOf],
  );
  const isDressing = inPlace !== null;
  const pager = useDays({ count, opensOn, holds: isDressing, calm, move });
  const { goTo } = pager;
  const at = Math.min(pager.at, count - 1);
  const { day } = days[at];

  // Until then it stands on a day nobody asked for: the first one, or the one
  // a saved copy is of, such as last night's. It is known once the phone has
  // said what today is and the right day is on screen.
  const isTakenOver = useIsTakenOver();
  const [knowsDay, setKnowsDay] = useState(false);
  useEffect(() => {
    if (isTakenOver && knowsAsked && at === opensOn) setKnowsDay(true);
  }, [isTakenOver, knowsAsked, at, opensOn]);
  // The day in the address follows, for a page opened again, and the other
  // pages of the trip open on the same day.
  useEffect(() => {
    if (pager.restsOn !== at || !knowsDay) return;
    keepPlace(trip.id, { look: "path", days: 1, day });
    onRest(1, day);
  }, [pager.restsOn, at, knowsDay, day, onRest, trip.id]);

  const isAway = inPlace !== null && !inPlace.leaving;
  useEffect(() => {
    const turn = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (isDressing || document.querySelector("dialog[open]")) return;
      const typing = (event.target as HTMLElement).closest?.(
        "input, textarea, select, [role=radiogroup], [role=menu]",
      );
      if (typing) return;
      event.preventDefault();
      goTo(at + (event.key === "ArrowRight" ? 1 : -1));
    };
    window.addEventListener("keydown", turn);
    return () => window.removeEventListener("keydown", turn);
  }, [goTo, at, isDressing]);

  const onTrip = Boolean(
    now && days[0].day <= now.today && now.today <= days[count - 1].day,
  );
  const light =
    onTrip && now ? lightAt(stampOf(now).slice(11)) : ("day" as const);

  const sideBySide = wide && count > 1;
  const last = Math.min(count - 1, at + 2);
  const beyond = sideBySide ? last + 1 : at + 1;
  /** What someone else wears, on a phone to the plan in front if they go. */
  const wornBeside = (other: Traveller) => {
    const theirs = { ...facts, plans: other.plans };
    const moment = momentOf(other.days[at], clock, theirs);
    if (wide) return outfitOn(moment);
    const row = other.days[at].stops;
    const stop =
      row.find(({ id }) => id === fronts[at]?.stop.id) ??
      leadOf(day, moment, clock);
    return stop && frontOf(row, stop, clock, theirs).wears;
  };
  const shownPlaces = placeOf.slice(at, (sideBySide ? last : at) + 1);
  const several = places.filter(({ name }) => name).length > 1;
  const placeName = (index: number) =>
    several ? places[placeOf[index]].name?.split(",")[0] : null;

  return (
    <div className={styles.screen}>
      <div
        ref={world}
        className={cn(styles.world, light === "evening" && DARK_SCENE)}
        data-dressing={inPlace ? "" : undefined}
        style={{ "--count": count } as CSSProperties}
      >
        {places.map(({ scene, name, to }, place) => (
          // biome-ignore lint/performance/noImgElement: a drawing that ships with the app, at the one size it is needed
          <img
            key={`${name}-${to}`}
            data-place={place}
            src={sceneFiles(scene, light).computer}
            alt=""
            aria-hidden
            draggable={false}
            fetchPriority={placeOf[opensOn] === place ? "high" : "low"}
            className={styles.backdrop}
          />
        ))}
        {places.some(({ scene }) => GROUND_OF[scene].tall) && (
          <div
            className={styles.haze}
            data-evening={light === "evening" ? "" : undefined}
            style={{
              opacity: shownPlaces.some(
                (place) => GROUND_OF[places[place].scene].tall,
              )
                ? 1
                : 0,
            }}
          />
        )}
        <section
          ref={pager.days}
          className={styles.days}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: a box that scrolls has to be reachable by keyboard
          tabIndex={0}
          aria-label="The days of the trip"
          inert={isDressing}
        >
          <div
            className={styles.track}
            // Before the page wakes up it cannot scroll, so the day to open on is
            // moved into view instead.
            style={
              pager.awake
                ? undefined
                : { transform: `translateX(calc(var(--col) * ${-opensOn}))` }
            }
          >
            {days.map((each, index) => (
              <DayPage
                key={each.day}
                day={each}
                index={index}
                moment={moments[index]}
                front={fronts[index]}
                row={rows[index].map((stop) => ({
                  stop,
                  over: isOver(stop, plans, now),
                  toPack: leftToPack(
                    stop.outfit ? looks[stop.outfit] : undefined,
                    daysAway,
                  ),
                }))}
                shape={land.shapes[index]}
                stand={land.stands[index]}
                path={
                  Math.abs(index - at) <= NEAR ? (
                    <DayPath
                      drawn={land.drawn[index]}
                      day={index}
                      edge={GROUND_OF[places[placeOf[index]].scene].edge}
                    />
                  ) : null
                }
                now={now}
                leaving={trip.start_date}
                hasSnow={places[placeOf[index]].scene.startsWith("snowy")}
                fact={[
                  placeName(index),
                  factOf(each, clock) ?? formatMonthDay(each.day),
                ]
                  .filter(Boolean)
                  .join(" · ")}
                looks={looks}
                who={who}
                bag={bag}
                bagOnWide={index === opensOn}
                late={now?.today === each.day && late}
                isWide={wide}
                isHere={index === at}
                isAway={inPlace?.day === index && !inPlace.leaving}
                onFront={(id) => putInFront(index, id)}
                onDress={(outfit) =>
                  !wide &&
                  !window.matchMedia(TOO_LOW).matches &&
                  dress(outfit, index)
                }
              />
            ))}
            <div
              ref={figures}
              className={cn(styles.path, styles.figures)}
              style={{ "--drawn": 1 } as CSSProperties}
            >
              {days.map((each, index) => {
                if (Math.abs(index - at) > NEAR) return null;
                const worn = wide
                  ? outfitOn(moments[index])
                  : fronts[index]?.wears;
                const look = worn ? looks[worn] : undefined;
                const { x, y } = land.stands[index];
                const undressed = isUndressed(
                  standsFor(moments[index], fronts[index], wide),
                  look,
                  { plans, now },
                );
                const label = `${who.name ?? "You"} on ${formatWeekday(each.day)}`;
                return (
                  <div
                    key={each.day}
                    data-day={index}
                    data-dressed={inPlace?.day === index ? "" : undefined}
                    className={styles.her}
                    style={
                      {
                        "--x": x / DAY,
                        "--down": shareDown(y),
                      } as CSSProperties
                    }
                  >
                    {/* She turns around in what she wears to the plan that was
                        put in front. */}
                    <div
                      key={undressed ? "outline" : (worn ?? "none")}
                      data-turns={picked[each.day] && !calm ? "" : undefined}
                    >
                      {undressed ? (
                        <Nobody label={`${label}, nothing chosen to wear`} />
                      ) : (
                        <StillFigure
                          pieces={
                            look?.pieces.length ? look.pieces : BASE_CLOTHES
                          }
                          styling={look?.styling}
                          figure={who.figure}
                          label={`${label}${look ? `, wearing ${look.name}` : ""}`}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {travellers.length > 1 && (
          <div
            className={styles.others}
            data-away={isAway ? "" : undefined}
            inert={isDressing}
          >
            {travellers
              .filter(({ id }) => id !== who.id)
              .map((other) => {
                const worn = wornBeside(other);
                const look = worn ? looks[worn] : undefined;
                return (
                  <button
                    key={other.id}
                    type="button"
                    onClick={() => keepPlace(trip.id, { who: other.id })}
                    aria-label={`Show ${other.name}’s days`}
                    className={cn(frost("tile"), "press", styles.other)}
                  >
                    <span aria-hidden>
                      <StillFigure
                        pieces={
                          look?.pieces.length ? look.pieces : BASE_CLOTHES
                        }
                        styling={look?.styling}
                        figure={other.figure}
                        label=""
                      />
                    </span>
                    <span>{other.name}</span>
                  </button>
                );
              })}
          </div>
        )}
        {now && (
          <NeedsPile
            key={who.id}
            spaceKey={spaceKey}
            trip={trip}
            needs={needs}
            today={now.today}
            sideBySide={wide}
            isAway={isAway}
            onPack={pack}
            onSay={onSay}
          />
        )}
        {inPlace && (
          <div
            style={
              {
                "--x": land.stands[inPlace.day].x / DAY - inPlace.day,
                "--down": shareDown(land.stands[inPlace.day].y),
              } as CSSProperties
            }
          >
            <inPlace.Overlay
              key={inPlace.outfit.id}
              {...wardrobe}
              spaceKey={spaceKey}
              outfit={inPlace.outfit}
              outfitsHref={looks[inPlace.outfit.id].href}
              stands={figures}
              day={inPlace.day}
              onLeave={onLeave}
              onLeft={onLeft}
            />
          </div>
        )}
      </div>

      {!isAway && (
        <TitleStrip
          menu={menu}
          title={
            sideBySide ? (
              formatDays(day, days[last].day)
            ) : (
              <>
                <span className="max-[429px]:text-xl max-[389px]:hidden">
                  {formatWeekday(day)}
                </span>
                <span className="min-[390px]:hidden">
                  {formatWeekday(day).slice(0, 3)}
                </span>
              </>
            )
          }
          letters={formatWeekday(day).length}
          below={
            <span className="as-typed min-w-0 truncate">
              {shortFactOf(day, now?.today)}
            </span>
          }
          beside={
            <Countdown
              start={trip.start_date}
              end={trip.end_date}
              nowOnServer={nowOnServer}
            />
          }
          turn={{
            before: days[at - 1] && {
              ...besideDay("before", days[at - 1].day),
              onPick: () => goTo(at - 1),
            },
            after: days[beyond] && {
              ...besideDay("after", days[beyond].day),
              onPick: () => goTo(at + 1),
            },
          }}
          tools={
            <TripTools
              spaceKey={spaceKey}
              tripId={trip.id}
              look="path"
              days={1}
            >
              <SceneryChoice
                lands={places}
                at={() => placeOf[at]}
                onPick={onScenery}
              />
            </TripTools>
          }
          zoom={{ spaceKey, trip, look: "path", days: 1, onPick: onZoom }}
          add={<AddAnything page="trip" day={day} isOneDay />}
        />
      )}
    </div>
  );
}
