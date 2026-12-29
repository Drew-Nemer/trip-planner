"use client";

import { Pause, Play, Scan } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  type CSSProperties,
  type FocusEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { frost } from "@/components/kit/day";
import { useReducedMotion } from "@/components/kit/motion/use-reduced-motion";
import type { Now } from "@/components/use-now";
import { BASE_CLOTHES, isOver, type Look } from "@/features/board/stops";
import { useHere } from "@/features/here/use-here";
import { OutfitFigure } from "@/features/outfits/outfit-figure";
import { type StripHandle, TimeStrip } from "@/features/path/time-strip";
import { PhotoInstead } from "@/features/photos/own-photos";
import { useOpenPlan } from "@/features/plan-panel/panel-host";
import type { SunTimes } from "@/features/sky/sun";
import type { TravelMode } from "@/lib/database.types";
import { formatMonthDay, formatTime, formatWeekday } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { type Building, openRoad } from "./doorstep";
import { drawRoute } from "./draw-route";
import {
  clockAt,
  clockWords,
  darkAt,
  momentNow,
  placedAt,
  type Route,
  whereAt,
} from "./journey";
import { alongLine } from "./line";
import type { MapTraveller } from "./load-map";
import { buildingAt, rideOf, SIZES, stampAt } from "./look-of-pins";
import { MapCredit } from "./map-credit";
import { MapPin } from "./map-pin";
import {
  comesApart,
  gather,
  numbersOf,
  type Pin,
  placesOf,
  standLeft,
  withWords,
} from "./pins";
import {
  type Box,
  type Camera,
  type Edges,
  fit,
  isInside,
  NEAREST,
  onWorld,
  type Spot,
  toScreen,
  widen,
  within,
  worldAt,
} from "./project";
import { ruler, type WidthOf } from "./ruler";
import type { Halt } from "./track";
import styles from "./trip-map.module.css";
import { useBackground } from "./use-background";
import { useCamera } from "./use-camera";
import { type Beat, usePlay } from "./use-play";
import { plateSize, wordsOf } from "./words";

/** What to look at while no plan has a place: all of North America. */
const NOWHERE: Camera = { x: 0.24, y: 0.385, zoom: 3 };
/**
 * While playing, a way is watched from no further off than this many steps.
 * On a whole trip the map moves less, and passes over the small ways.
 */
const TOO_FAR = { day: 2, trip: 3.5 };
/**
 * How many steps further off the map goes to show the airport too, or a road
 * that swings out.
 */
const SMALLER = 0.8;
/** How near the edge a road may come, which has neither building nor name. */
const BRINK = 12;
/** A way that is shorter than this from close by, in pixels, is none. */
const NEXT_DOOR = 60;
/** What stands lower than this above the bars is partly under them. */
const UNDER = 24;
/** Pins are sorted anew at most this often while the map flies. */
const SORT_EVERY = 120;

type Seen = { box: Box; edges: Edges };
/** What there is to draw of them: at which halt, and in what. */
type Seat = {
  here: number;
  by: TravelMode | null;
  isWest: boolean;
  day: string | undefined;
};

/** Whether something at a pin is on that day. Without a day, all of it is. */
const isOn = ({ halts }: Pin, day: string | null) =>
  day === null || halts.some((halt) => halt.day === day);

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** How large the map is, and how much of it the bars leave free. */
function useSeen(
  stage: { current: HTMLElement | null },
  sight: { current: HTMLElement | null },
): Seen | null {
  const [seen, setSeen] = useState<Seen | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: both are there from the start
  useLayoutEffect(() => {
    const [whole, free] = [stage.current, sight.current];
    if (!whole || !free) return;
    const measure = () => {
      const [all, clear] = [whole, free].map((one) =>
        one.getBoundingClientRect(),
      );
      // On a page that is put away nothing has a size.
      if (all.width === 0) return;
      const next: Seen = {
        box: { width: all.width, height: all.height },
        edges: {
          top: clear.top - all.top,
          right: 0,
          bottom: all.bottom - clear.bottom,
          left: 0,
        },
      };
      setSeen((before) =>
        JSON.stringify(before) === JSON.stringify(next) ? before : next,
      );
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(whole);
    watch.observe(free);
    return () => watch.disconnect();
  }, []);
  return seen;
}

/**
 * The map itself: the land, the way across it, a pin for each place, and them
 * going along it. The strip of time below moves them, by hand or by playing.
 * One camera moves the land, the way and the pins together, in one frame.
 */
export function MapStage({
  view,
  label,
  route,
  ideas,
  frameOn,
  frameAlso,
  opensAt,
  isTrip,
  who,
  looks,
  suns,
  now,
  townOn,
  chips,
  empty,
  onSame,
  onDay,
}: {
  /** Whose, and which days: when it changes, they start anew. */
  view: string;
  label: string;
  route: Route;
  ideas: Halt[];
  /** What the map shows when it opens. */
  frameOn: Spot[];
  /** And this as well, where that does not make the rest much smaller. */
  frameAlso: Spot[];
  /** The halt they stand at when it opens. */
  opensAt: number;
  isTrip: boolean;
  who: MapTraveller;
  looks: Record<string, Look>;
  suns: Record<string, SunTimes>;
  now: Now | null;
  townOn: (day: string) => string | null;
  /** On top of the strip of time, at its left end. */
  chips: ReactNode;
  /** In place of the strip, when there is nowhere to go. */
  empty: ReactNode;
  /** Several plans at one address: which of them? */
  onSame: (planIds: string[]) => void;
  /** They came to a plan of this day. */
  onDay: (day: string) => void;
}) {
  const { halts } = route;
  const { plans, wears, figure, name } = who;
  const calm = useReducedMotion();
  const openPlan = useOpenPlan();
  // Only for who turned it on. The map never goes there by itself: what it
  // asks the map service for would tell where they are.
  const phone = useHere(true);
  const router = useRouter();

  const stage = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLCanvasElement>(null);
  const sight = useRef<HTMLDivElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const strip = useRef<StripHandle>(null);
  const nodes = useRef(new Map<string, HTMLElement>());
  const keep = (key: string) => (node: HTMLElement | null) => {
    if (node) nodes.current.set(key, node);
    else nodes.current.delete(key);
  };

  const seen = useSeen(stage, sight);
  const isWide = (seen?.box.width ?? 0) >= 768;
  const sizes = isWide ? SIZES.wide : SIZES.phone;
  /** Clear of the bars, with room for a building above and a name below. */
  const edges = useMemo(
    (): Edges => ({
      top: (seen?.edges.top ?? 0) + sizes.man,
      right: isWide ? 120 : 84,
      bottom: (seen?.edges.bottom ?? 0) + 100,
      left: isWide ? 120 : 84,
    }),
    [seen, sizes, isWide],
  );
  /** All of the days that are shown, by their places. */
  const byPlaces = useMemo(() => {
    if (!seen) return null;
    const all = [...frameOn, ...frameAlso];
    const near = fit(frameOn, seen.box, edges);
    const far = fit(all, seen.box, edges);
    if (near && far && near.zoom - far.zoom <= SMALLER) {
      return { camera: far, spots: all };
    }
    if (near) return { camera: near, spots: frameOn };
    return { camera: far ?? within(NOWHERE, seen.box), spots: all };
  }, [seen, frameOn, frameAlso, edges]);
  /** And with the ways between them, where one of those would run off. */
  const frame = useMemo(() => {
    if (!seen || !byPlaces) return null;
    const { camera: near, spots } = byPlaces;
    const isShown = (end: Spot | undefined) =>
      spots.some(({ x, y }) => x === end?.x && y === end.y);
    const ways = route.stretches
      .flat()
      .filter((line) => isShown(line.spots[0]) && isShown(line.spots.at(-1)))
      .flatMap((line) => line.spots);
    const brink: Edges = {
      top: seen.edges.top + BRINK,
      right: BRINK,
      bottom: seen.edges.bottom + BRINK,
      left: BRINK,
    };
    if (ways.every((spot) => isInside(near, seen.box, spot, brink))) {
      return near;
    }
    const all = [
      { spots, edges },
      { spots: ways, edges: brink },
    ];
    return widen(near, seen.box, all, SMALLER) ?? near;
  }, [seen, byPlaces, route, edges]);

  /** Where they are along the way, and how long they have been there. */
  const beat = useRef<Beat>({ moment: opensAt, stayed: 0 });
  const [seat, setSeat] = useState<Seat>({
    here: opensAt,
    by: null,
    isWest: false,
    day: halts[opensAt]?.day,
  });
  /** How close the map is, in steps, to know which pins share one. */
  const [step, setStep] = useState(10);
  const sorted = useRef({ step: 10, at: 0, timer: 0 });
  /** Somebody moved the map away from what it showed by itself. */
  const [isAway, setIsAway] = useState(false);
  const isFollowing = useRef(true);
  /** Where the map went by itself, for the names to keep inside of it. */
  const [aim, setAim] = useState<Camera | null>(null);
  /** The trip plays: only the day it is at stands out. */
  const [isTouring, setIsTouring] = useState(false);
  const litDay = isTrip && isTouring ? (seat.day ?? null) : null;
  /** The map has moved since whose it is could be read. */
  const [isCreditFolded, setIsCreditFolded] = useState(false);

  /** Known once the page has its letters. */
  const [widthOf, setWidthOf] = useState<WidthOf | null>(null);
  useEffect(() => {
    let isGone = false;
    document.fonts.ready.then(() => {
      if (!isGone) setWidthOf(() => ruler(sizes.letters));
    });
    return () => {
      isGone = true;
    };
  }, [sizes]);

  const places = useMemo(() => placesOf(halts, ideas), [halts, ideas]);
  const numbers = useMemo(() => numbersOf(halts), [halts]);
  const pins = useMemo(
    () => gather(places, step, sizes.room),
    [places, step, sizes],
  );
  const drawn = useMemo(
    () =>
      pins.map((pin) => {
        // The hotel stands for the town it is in.
        const main =
          pin.halts.find(
            ({ base, stop }) => base || stop?.plan.category === "lodging",
          ) ?? pin.halts[0];
        const building = buildingAt(pin.isBase ? main : pin.halts[0], plans);
        const words = wordsOf(pin, { numbers, isTrip, townOn });
        const size = plateSize(words, sizes.name, widthOf ?? undefined);
        return {
          pin,
          words,
          building,
          widest: size.text,
          photoOf: (pin.isBase ? main : pin.halts[0]).stop?.plan.id ?? "",
          shape: {
            tall: building.day.height * sizes.shrink,
            wide: building.day.width * sizes.shrink,
            plate: size.wide,
            small: size.small,
            low: size.low,
          },
        };
      }),
    [pins, numbers, isTrip, townOn, plans, sizes, widthOf],
  );
  const pinAt = useCallback(
    (index: number): Pin | undefined => {
      const known = placedAt(halts, index);
      return pins.find(({ halts: own }) =>
        own.some(({ key }) => key === known?.key),
      );
    },
    [pins, halts],
  );
  const hereKey = pinAt(seat.here)?.key ?? null;
  const onLeft = useMemo(
    () =>
      standLeft(
        pins,
        drawn.map(({ shape }) => shape),
        step,
        sizes.man,
      ),
    [pins, drawn, step, sizes],
  );
  /** Spots along the way they can see, close enough to each other. */
  const wayside = useMemo(
    () =>
      route.stretches.flatMap((between, index) =>
        litDay && route.halts[index + 1].day !== litDay
          ? []
          : between.flatMap((line) =>
              line.length === 0
                ? []
                : Array.from({ length: 25 }, (_, at) =>
                    alongLine(line, at / 24),
                  ),
            ),
      ),
    [route, litDay],
  );
  const named = useMemo(
    () =>
      withWords(
        pins,
        drawn.map(({ shape }) => shape),
        // At rest every pixel counts, and the step is only near enough.
        aim && Math.abs(aim.zoom - step) <= 0.1 ? aim.zoom : step,
        hereKey,
        {
          says: (pin) => isOn(pin, litDay),
          sight:
            aim && seen ? { middle: aim.x, wide: seen.box.width } : undefined,
          stands: {
            tall: sizes.man,
            isLeft: hereKey !== null && onLeft.has(hereKey),
          },
          way: wayside,
        },
      ),
    [pins, drawn, step, hereKey, litDay, aim, seen, sizes, onLeft, wayside],
  );

  const sunOn = useCallback((day: string) => suns[day], [suns]);
  const latest = useRef(() => {});
  const waiting = useRef(0);
  const redraw = useCallback(() => {
    if (waiting.current) return;
    waiting.current = requestAnimationFrame(() => {
      waiting.current = 0;
      latest.current();
    });
  }, []);
  useEffect(
    () => () => {
      cancelAnimationFrame(waiting.current);
      waiting.current = 0;
      clearTimeout(sorted.current.timer);
      sorted.current.timer = 0;
    },
    [],
  );

  const { camera, flyTo, follow } = useCamera({
    stage: ground,
    box: seen?.box ?? null,
    onMove: redraw,
    onHand: () => {
      isFollowing.current = false;
      setIsAway(true);
      setIsTouring(false);
      setIsCreditFolded(true);
    },
  });
  /** Where the map went last, until somebody slides along the way. */
  const goal = useRef<Camera | null>(null);
  const goSee = useCallback(
    (to: Camera, ms: number) => {
      goal.current = to;
      setAim(to);
      flyTo(to, ms);
    },
    [flyTo],
  );
  const show = useBackground(world, camera, seen !== null);

  /** Beside the building they are at, on the screen. */
  const standsAt = useCallback(
    (index: number, looksAt: Camera, box: Box): Spot | null => {
      const pin = pinAt(index);
      const one = drawn.find((each) => each.pin === pin);
      if (!pin || !one) return null;
      const { x, y } = toScreen(looksAt, box, pin.spot);
      const beside = one.shape.wide / 2 + sizes.man * 0.16;
      return { x: onLeft.has(pin.key) ? x - beside : x + beside, y: y + 2 };
    },
    [pinAt, drawn, onLeft, sizes],
  );

  /** Where the open road begins and ends after a halt, at one height. */
  const roadAfter = useMemo(() => {
    const known = new Map<string, ReturnType<typeof openRoad>>();
    return (index: number, zoom: number) => {
      const key = `${index} ${zoom.toFixed(2)}`;
      const before = known.get(key);
      if (before !== undefined) return before;
      const [from, to] = [index, index + 1].map((at): Building | null => {
        const one = drawn.find(({ pin }) => pin === pinAt(at));
        return one ? { spot: one.pin.spot, ...one.shape } : null;
      });
      const road =
        from && to ? openRoad(route, index, [from, to], sizes.man, zoom) : null;
      known.set(key, road);
      return road;
    };
  }, [route, drawn, pinAt, sizes]);

  const draw = useCallback(() => {
    const looksAt = camera.current;
    const sheet = paper.current;
    const ctx = sheet?.getContext("2d");
    if (!seen || !looksAt || !sheet || !ctx) return;
    const { box } = seen;
    const { moment, stayed } = beat.current;

    // Which pins share one is thought over again when the height changes,
    // though not with each frame of a flight.
    const near = Math.round(looksAt.zoom * 5) / 5;
    if (near !== sorted.current.step) {
      const wait = sorted.current.at + SORT_EVERY - performance.now();
      if (wait <= 0) {
        sorted.current.step = near;
        sorted.current.at = performance.now();
        setStep(near);
      } else if (!sorted.current.timer) {
        sorted.current.timer = window.setTimeout(() => {
          sorted.current.timer = 0;
          redraw();
        }, wait);
      }
    }

    const dots = Math.min(2, window.devicePixelRatio || 1);
    const [across, down] = [box.width * dots, box.height * dots].map(
      Math.round,
    );
    if (sheet.width !== across || sheet.height !== down) {
      sheet.width = across;
      sheet.height = down;
    }
    ctx.setTransform(dots, 0, 0, dots, 0, 0);
    ctx.clearRect(0, 0, box.width, box.height);
    const at = whereAt(route, moment);
    const day = halts[Math.ceil(moment)]?.day;
    const lit = litDay && (day ?? null);
    drawRoute(ctx, {
      route,
      camera: looksAt,
      box,
      here: { moment, stretch: at?.stretch ?? 0, part: at?.part ?? 0 },
      litDay: lit,
      withGrid: !world.current?.hasAttribute("data-seen"),
    });
    show(looksAt);

    const put = (key: string, { x, y }: Spot, front: number) => {
      const node = nodes.current.get(key);
      if (!node) return;
      node.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      node.style.zIndex = String(Math.max(1, Math.round(y) + front));
      node.style.visibility = "visible";
    };
    for (const { pin, shape } of drawn) {
      const spot = toScreen(looksAt, box, pin.spot);
      // The one they are at lies on top, and what stands south is in front.
      put(pin.key, spot, pin.key === hereKey ? 4000 : 1000);
      // Beside the day that plays, nothing of another one lies under the bars.
      const isUnder =
        spot.y > box.height - seen.edges.bottom - UNDER ||
        spot.y - shape.tall < seen.edges.top;
      const node = nodes.current.get(pin.key);
      if (node && isUnder && !isOn(pin, lit)) node.style.visibility = "hidden";
    }

    if (phone) put("phone", toScreen(looksAt, box, onWorld(phone)), 4500);

    if (at) {
      const index = Math.floor(moment);
      const part = moment - index;
      const on = toScreen(looksAt, box, at);
      const [before, after] = [index, index + 1].map((stop) =>
        standsAt(Math.min(stop, halts.length - 1), looksAt, box),
      );
      const road = at.by === null ? null : roadAfter(index, looksAt.zoom);
      const isOnRoad = road && part >= road.from && part <= road.to;
      /** From one spot to another, for a stretch of the way. */
      const between = (from: Spot | null, to: Spot | null, t: number): Spot =>
        from && to
          ? { x: mix(from.x, to.x, t), y: mix(from.y, to.y, t) }
          : (from ?? to ?? on);
      const spotAt = (one: number) => {
        const there = whereAt(route, index + one);
        return there && toScreen(looksAt, box, there);
      };
      if (at.by === null) put("her", before ?? on, 5000);
      else if (isOnRoad) put("her", on, 5000);
      else {
        // Out of the door, up to the next, or just around the corner. On these
        // steps the buildings stand in front of them.
        const feet = !road
          ? between(before, after, part)
          : part < road.from
            ? between(before, spotAt(road.from), part / road.from)
            : between(spotAt(road.to), after, (part - road.to) / (1 - road.to));
        put("her", feet, 0);
      }
      // On the last steps to a door they are out of the car.
      const by = isOnRoad ? at.by : null;
      const next = { here: Math.round(moment), by, isWest: at.isWest, day };
      setSeat((was) =>
        was.here === next.here &&
        was.by === next.by &&
        was.day === next.day &&
        (by === null || was.isWest === next.isWest)
          ? was
          : next,
      );
    }

    const dark = darkAt(route, moment, stayed, sunOn).toFixed(2);
    if (stage.current && stage.current.dataset.dark !== dark) {
      stage.current.dataset.dark = dark;
      stage.current.style.setProperty("--dark", dark);
    }
    if (clock.current) {
      const minutes = clockAt(route, moment, stayed);
      clock.current.textContent =
        minutes === null ? "Play" : clockWords(minutes);
    }
  }, [
    seen,
    route,
    halts,
    drawn,
    hereKey,
    litDay,
    phone,
    standsAt,
    roadAfter,
    sunOn,
    camera,
    show,
    redraw,
  ]);
  useLayoutEffect(() => {
    latest.current = draw;
    draw();
  });

  // ---- The camera ----

  // It opens on all of the days it shows, and flies there when those change.
  // Where somebody looks at something else, a new plan does not take it away.
  const framed = useRef<{
    view: string;
    box: Box;
    byPlaces: typeof byPlaces;
    frame: Camera;
  } | null>(null);
  useLayoutEffect(() => {
    if (!frame || !seen) return;
    const last = framed.current;
    if (last?.frame === frame) return;
    const isSameLook = last?.view === view && last.box === seen.box;
    framed.current = { view, box: seen.box, byPlaces, frame };
    if (isSameLook && !isFollowing.current) return;
    if (isSameLook && last.byPlaces === byPlaces) {
      // Only a road has come in. It moves nobody who is on their way.
      if (goal.current === last.frame) goSee(frame, calm ? 0 : 900);
      return;
    }
    isFollowing.current = true;
    setIsAway(false);
    setIsTouring(false);
    const isJump = !last || last.box !== seen.box || calm;
    goSee(frame, isJump ? 0 : 900);
  }, [frame, byPlaces, seen, view, calm, goSee]);

  const farOf = useCallback(
    (index: number) =>
      (route.stretches[index] ?? []).reduce(
        (sum, { length }) => sum + length,
        0,
      ),
    [route],
  );
  /** What to show while they go from a halt to the next. */
  const watch = useCallback(
    (index: number): Camera | null => {
      if (!seen || !frame) return null;
      const spots = [
        ...(route.stretches[index] ?? []).flatMap((line) => line.spots),
        ...[route.at[index], route.at[index + 1]].flatMap((spot) => spot ?? []),
      ];
      const close = fit(spots, seen.box, edges, 14.5);
      // To the house next door the map stays as it is.
      if (!close || farOf(index) * worldAt(close.zoom) < NEXT_DOOR) return null;
      const day = halts[Math.min(index + 1, halts.length - 1)].day;
      const ofDay = fit(
        [
          ...spots,
          ...halts.flatMap((halt) =>
            halt.day === day && halt.point ? [onWorld(halt.point)] : [],
          ),
        ],
        seen.box,
        edges,
      );
      const tooFar = isTrip ? TOO_FAR.trip : TOO_FAR.day;
      const nearly: Edges = {
        top: edges.top - 9,
        right: edges.right - 9,
        bottom: edges.bottom - 9,
        left: edges.left - 9,
      };
      const holds = (one: Camera) =>
        spots.every((spot) => isInside(one, seen.box, spot, nearly));
      // As still as it can be: only a way too small to see is looked at from
      // closer by.
      return (
        [frame, ofDay].find(
          (one) => one && close.zoom - one.zoom <= tooFar && holds(one),
        ) ?? close
      );
    },
    [seen, frame, edges, route, halts, isTrip, farOf],
  );

  // ---- Going along ----

  const { isPlaying, play, pause } = usePlay({
    count: halts.length,
    isQuick: isTrip,
    calm,
    farOf: (index) => {
      const from = watch(index);
      return from && seen
        ? (farOf(index) * worldAt(from.zoom)) / seen.box.width
        : 0;
    },
    onBeat: (next) => {
      const day = halts[Math.round(next.moment)]?.day;
      if (day && day !== halts[Math.round(beat.current.moment)]?.day) {
        onDay(day);
      }
      beat.current = next;
      redraw();
    },
    onLeave: (index, ms) => {
      strip.current?.slideTo(
        Math.min(index + 1, halts.length - 1),
        calm ? "instant" : "smooth",
      );
      const to = isFollowing.current && watch(index);
      if (to) goSee(to, calm ? 0 : Math.min(1000, ms * 0.8));
    },
    onDone: () => {
      setIsTouring(false);
      if (isFollowing.current && frame) goSee(frame, calm ? 0 : 1000);
    },
  });
  const playing = useRef(false);
  useLayoutEffect(() => {
    playing.current = isPlaying;
  });

  const startPlaying = () => {
    const { moment } = beat.current;
    const from = moment > halts.length - 1.02 ? 0 : moment;
    isFollowing.current = true;
    setIsAway(false);
    setIsTouring(true);
    setIsCreditFolded(true);
    if (from !== moment) strip.current?.slideTo(0, "instant");
    const to = watch(Math.floor(from));
    if (to) goSee(to, calm ? 0 : 700);
    // From here on, what the strip says does not move them.
    playing.current = true;
    play(from);
  };

  const slid = useCallback(
    (at: number) => {
      if (playing.current || Math.abs(at - beat.current.moment) < 0.002) return;
      beat.current = { moment: at, stayed: 0 };
      const near = halts[Math.round(at)];
      if (near) onDay(near.day);
      redraw();
      if (seen) {
        goal.current = null;
        follow(
          () => whereAt(route, beat.current.moment),
          { ...edges, left: 48, right: 72 },
          calm,
        );
      }
    },
    [halts, route, seen, edges, calm, follow, redraw, onDay],
  );

  // They stand where they are now, also once the browser knows the time. When
  // a plan is added or moved they stay at the one they were at.
  const settled = useRef({ view, opensAt, halts });
  useLayoutEffect(() => {
    const last = settled.current;
    settled.current = { view, opensAt, halts };
    if (last.halts === halts && last.view === view && last.opensAt === opensAt)
      return;
    let to = opensAt;
    if (last.view === view && last.opensAt === opensAt) {
      const was = last.halts[Math.round(beat.current.moment)]?.key;
      const again = halts.findIndex(({ key }) => key === was);
      if (again === Math.round(beat.current.moment)) return;
      if (again !== -1) to = again;
    }
    pause();
    playing.current = false;
    beat.current = { moment: to, stayed: 0 };
    strip.current?.slideTo(to, "instant");
    draw();
  }, [view, opensAt, halts, pause, draw]);

  const goTo = (index: number) => {
    pause();
    playing.current = false;
    if (index === beat.current.moment) return;
    strip.current?.slideTo(index, calm ? "instant" : "smooth");
  };

  const pick = (pin: Pin) => {
    if (comesApart(pin)) {
      const spots = pin.halts.flatMap(({ point }) =>
        point ? [onWorld(point)] : [],
      );
      const to = seen && fit(spots, seen.box, edges, NEAREST);
      pause();
      isFollowing.current = false;
      setIsAway(true);
      setIsTouring(false);
      if (to) goSee(to, calm ? 0 : 800);
      return;
    }
    const own = pin.halts.flatMap(({ index }) => index ?? []);
    if (own.length > 0 && !own.includes(seat.here)) goTo(own[0]);
    else pause();
    const ids = new Set(pin.halts.flatMap(({ stop: at }) => at?.plan.id ?? []));
    if (ids.size > 1) onSame([...ids]);
    else {
      const [id = pin.halts[0].base?.planId] = ids;
      if (id) openPlan(id);
    }
  };

  /** A pin reached with the Tab key is brought into sight. */
  const focused = (event: FocusEvent) => {
    if (!event.target.matches(":focus-visible")) return;
    const key = [...nodes.current].find(([, node]) =>
      node.contains(event.target),
    )?.[0];
    const pin = pins.find((one) => one.key === key);
    if (pin) follow(() => pin.spot, edges, calm);
  };

  // ---- What is drawn of them ----

  const stood = halts[seat.here];
  const look = looks[lookAt(halts, seat.here, wears) ?? ""];
  const ride = rideOf(seat.by);
  const nowAt = useMemo(() => now && momentNow(halts, now), [halts, now]);
  const canGo = halts.some(({ point }) => point);
  const days = [...new Set(halts.map(({ day }) => day))];

  return (
    <div ref={stage} className={styles.stage}>
      <section
        ref={ground}
        aria-label={label}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the map is moved with the arrow keys
        tabIndex={0}
        className={styles.ground}
        onFocus={focused}
      >
        <div ref={world} aria-hidden className={styles.world} />
        <canvas ref={paper} aria-hidden className={styles.lines} />
        <div aria-hidden className={styles.night} />
        {drawn.map(({ pin, words, widest, building, photoOf, shape }) => (
          <MapPin
            key={pin.key}
            ref={keep(pin.key)}
            words={words}
            label={readOut(pin, words)}
            building={building}
            photoOf={photoOf}
            tall={shape.tall}
            widest={widest}
            side={named.get(pin.key)}
            isHere={pin.key === hereKey && seat.by === null}
            isMaybe={pin.isMaybe}
            isOver={
              !pin.isBase &&
              pin.halts.every(
                ({ stop: at }) => at !== null && isOver(at, plans, now),
              )
            }
            onPick={() => pick(pin)}
          />
        ))}
        {phone && (
          <div ref={keep("phone")} className={styles.at}>
            <span role="img" aria-label="You are here" className={styles.dot} />
          </div>
        )}
        {canGo && (
          <div ref={keep("her")} className={styles.at}>
            <button
              type="button"
              className={styles.her}
              data-riding={ride ? "" : undefined}
              tabIndex={ride ? -1 : undefined}
              aria-label={`${name ?? "You"}${stood?.stop ? ` at ${stood.stop.name}` : ""}${look ? `, wearing ${look.name}` : ""}`}
              style={
                {
                  height: ride ? ride.tall * sizes.man * 1.12 : sizes.man,
                } as CSSProperties
              }
              onClick={() => {
                pause();
                if (look) router.push(look.href);
                else if (stood?.stop) openPlan(stood.stop.plan.id, "outfits");
              }}
            >
              <span className={styles.shadow} aria-hidden />
              {ride ? (
                // biome-ignore lint/performance/noImgElement: a small picture that is already the right size
                <img
                  src={ride.image.src}
                  width={ride.image.width}
                  height={ride.image.height}
                  alt=""
                  draggable={false}
                  className={cn(seat.isWest && "-scale-x-100")}
                />
              ) : (
                <OutfitFigure
                  pieces={look?.pieces.length ? look.pieces : BASE_CLOTHES}
                  styling={look?.styling}
                  figure={figure}
                  label=""
                />
              )}
            </button>
          </div>
        )}
      </section>
      <div ref={sight} aria-hidden className={styles.sight} />

      <div className={styles.dock}>
        <div className={styles.chips}>
          <div className="flex items-center gap-2">
            {!isPlaying && chips}
            {isAway && (
              <button
                type="button"
                aria-label={
                  isTrip ? "Show the whole trip" : "Show all of the day"
                }
                className={cn(frost("bar"), "press", styles.chip)}
                onClick={() => {
                  isFollowing.current = true;
                  setIsAway(false);
                  setIsTouring(false);
                  if (frame) goSee(frame, calm ? 0 : 700);
                }}
              >
                <Scan className="size-5" aria-hidden />
              </button>
            )}
          </div>
          <MapCredit
            isFolded={isCreditFolded}
            onOpen={() => setIsCreditFolded(false)}
          />
        </div>
        {canGo ? (
          <div
            className={cn(frost("bar"), styles.bar)}
            onKeyDownCapture={({ target }) => {
              if (!(target as Element).closest(`.${styles.play}`)) pause();
            }}
          >
            {halts.length > 1 && (
              <button
                type="button"
                className={styles.play}
                aria-label={
                  isPlaying
                    ? "Pause"
                    : isTrip
                      ? "Play the trip"
                      : "Play the day"
                }
                onClick={isPlaying ? pause : startPlaying}
              >
                <span>
                  {isPlaying ? (
                    <Pause className="size-5" fill="currentColor" aria-hidden />
                  ) : (
                    <Play className="size-5" fill="currentColor" aria-hidden />
                  )}
                </span>
                <span ref={clock} />
              </button>
            )}
            {/* A hand on the strip takes over from playing. */}
            <div
              className="min-w-0 flex-1"
              onPointerDownCapture={pause}
              onWheelCapture={pause}
            >
              <TimeStrip
                key={view}
                handle={strip}
                className={styles.strip}
                startAt={opensAt}
                now={nowAt}
                onSlide={slid}
                onPick={(id) => {
                  const index = halts.findIndex(({ key }) => key === id);
                  const planId =
                    halts[index].stop?.plan.id ?? halts[index].base?.planId;
                  if (index === seat.here && planId) openPlan(planId);
                  else goTo(index);
                }}
                days={days.map((day) => ({
                  day,
                  name: isTrip
                    ? `${formatWeekday(day).slice(0, 3)} ${Number(day.slice(8))}`
                    : formatMonthDay(day),
                  today: day === now?.today,
                  items: halts.flatMap((halt, index) =>
                    halt.day === day
                      ? [stripItem(halt, index, halts, who, now)]
                      : [],
                  ),
                }))}
              />
            </div>
          </div>
        ) : (
          <div className={cn(frost("open"), styles.note)}>{empty}</div>
        )}
      </div>
    </div>
  );
}

/** At the hotel they have on what they leave in, or came back in. */
function lookAt(
  halts: Halt[],
  index: number,
  wears: Record<string, string | null>,
): string | null {
  const own = (halt: Halt | undefined) =>
    (halt?.stop && wears[halt.stop.id]) ?? null;
  const here = halts[index];
  if (!here) return null;
  if (here.stop) return own(here);
  const isStart = halts[index + 1]?.day === here.day;
  return own(halts[index + (isStart ? 1 : -1)]);
}

/** A pin in words: "2, lunch, 12:30 PM". */
const readOut = (
  { isBase, isMaybe, halts }: Pin,
  { number, when, name }: ReturnType<typeof wordsOf>,
) =>
  [
    number,
    // An idea has a question mark behind its name already.
    isMaybe ? `Idea: ${name.replace(/\?$/, "")}` : name,
    when,
    isBase && halts.some(({ base }) => base?.kind !== "home") && "the stay",
  ]
    .filter(Boolean)
    .join(", ");

function stripItem(
  halt: Halt,
  index: number,
  halts: Halt[],
  { plans }: MapTraveller,
  now: Now | null,
) {
  const { stop, base, key } = halt;
  const image = stampAt(halt, plans);
  const isStart = halts[index + 1]?.day === halt.day;
  return {
    id: key,
    name: stop?.name ?? base?.name ?? "",
    hour: stop
      ? stop.checkOut && halt.from === null
        ? "Check out"
        : stop.time && formatTime(stop.time)
      : isStart
        ? "Start"
        : "Back",
    over: stop ? isOver(stop, plans, now) : false,
    picture: (
      <PhotoInstead planId={stop?.plan.id ?? ""} className={styles.stamp}>
        {/* biome-ignore lint/performance/noImgElement: a small picture that is already the right size */}
        <img
          src={image.src}
          width={image.width}
          height={image.height}
          alt=""
          draggable={false}
        />
      </PhotoInstead>
    ),
  };
}
