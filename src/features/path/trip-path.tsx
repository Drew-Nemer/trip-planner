"use client";

import { ArrowDown, ChevronRight, Plus } from "lucide-react";
import {
  type CSSProperties,
  type PointerEvent,
  type TouchEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useReducedMotion } from "@/components/kit/motion/use-reduced-motion";
import { useNow } from "@/components/use-now";
import { useStartAdding } from "@/features/add-plan/adding";
import {
  BASE_CLOTHES,
  isOver,
  minutesOf,
  type Stop,
  stopFor,
  stopNow,
} from "@/features/board/stops";
import { asMaybe } from "@/features/itinerary/kinds";
import { partOfDay } from "@/features/itinerary/loose-time";
import { stampOf } from "@/features/itinerary/over";
import type { Said } from "@/features/leaving/steps";
import { keepPlace, keptIn } from "@/features/navigation/trip-place";
import { type DayFacts, whereInDay } from "@/features/now/where";
import { OutfitFigure } from "@/features/outfits/outfit-figure";
import { PhotoInstead } from "@/features/photos/own-photos";
import { BUILDINGS } from "@/features/pictures/building-files";
import { planBuilding } from "@/features/pictures/buildings";
import { horizonAt, sceneFiles } from "@/features/pictures/scene-files";
import type { Scene } from "@/features/pictures/scenery";
import { RIDES } from "@/features/pictures/standing";
import { pickPicture, planPictures } from "@/features/pictures/subjects";
import { useOpenPlan } from "@/features/plan-panel/panel-host";
import { OpenMark } from "@/features/still-open/open-mark";
import { useStillOpen } from "@/features/still-open/still-open-plans";
import type { Stamp } from "@/lib/clock";
import { formatMonthDay, formatTime, formatWeekday } from "@/lib/dates";
import { besideOf, makeRoom } from "./beside";
import { glide } from "./glide";
import {
  clamp,
  type Hill,
  LEAST,
  mix,
  namedNext,
  see,
  share,
  under,
} from "./hill";
import { LANDS, paint, slabsOn, treesFor } from "./paint";
import { dayStoodOn, isRide, type PathDay } from "./path-days";
import {
  alongAt,
  atAlong,
  layRoute,
  nearestAt,
  onRoad,
  pulledTo,
  type RouteDay,
  type Sizes,
  stretchOf,
} from "./route";
import { type StripHandle, TimeStrip } from "./time-strip";
import styles from "./trip-path.module.css";
import type { Looks, Walker } from "./walkers";

const onResize = (change: () => void) => {
  window.addEventListener("resize", change);
  return () => window.removeEventListener("resize", change);
};
const useSize = () => {
  const size = useSyncExternalStore(
    onResize,
    () => `${document.documentElement.clientWidth}x${window.innerHeight}`,
    () => "390x844",
  );
  return useMemo(() => size.split("x").map(Number), [size]);
};

/** Everything that depends on how large the screen is. */
function measures(width: number, height: number) {
  const phone = width < 768;
  const small = Math.min(1, width / 390);
  return phone
    ? {
        phone,
        horizon: Math.round(Math.max(150, height * 0.205)),
        /** How tall people are, and how much smaller the buildings' pictures. */
        man: 94,
        shrink: 0.13,
        /** How far behind the road a doorstep is. */
        setback: 27,
        road: 18,
        step: 12,
        /** A name on two lines, and what a building needs beside one. */
        plate: 58,
        clear: 26,
        widest: 128,
        tree: 40,
        letter: 7,
        least: 64,
        most: 114,
        sign: { day: 56 * small, letter: 11.6, most: 196 * small, open: 84 },
        route: {
          reach: width / 2 - 14,
          edge: width / 2 / LEAST + 40,
          gap: 150,
          legGap: 140,
          view: 122,
          shared: false,
        },
      }
    : {
        phone,
        horizon: Math.round(Math.max(160, height * 0.25)),
        man: 132,
        shrink: 0.188,
        setback: 36,
        road: 24,
        step: 16,
        plate: 58,
        clear: 48,
        widest: 190,
        tree: 58,
        letter: 7.2,
        least: 112,
        most: 168,
        sign: { day: 104, letter: 11.6, most: 260, open: 120 },
        route: {
          reach: Math.min(width / 2 - 48, 720),
          edge: width / 2 / LEAST + 60,
          gap: 200,
          legGap: 168,
          view: 196,
          shared: true,
        },
      };
}

type Measures = ReturnType<typeof measures>;

/** One of the trip's places. Without a name it gets no board of its own. */
export type Place = {
  name: string | null;
  scene: Scene;
  from: string;
  to: string;
};

/** What a plate takes up with its name on one line, and what a second adds. */
const PLATE = { tall: 38 + 12, line: 16 };

/** Between one plate and the next, or their names read as one line. */
const BETWEEN = 12;

/** How far below the front row things begin to fade, and over what way. */
const LOW = 96;
const FADE = 46;

/** What a plate says: its building shows which place she checks out of. */
const nameOn = ({ name, checkOut, plan }: Stop) =>
  checkOut ? "Check out" : plan.status === "idea" ? asMaybe(name) : name;

/** The room a name needs on a plate, on two lines at the most. */
function roomFor(name: string, { letter, least, most }: Measures): number {
  const words = name.split(" ");
  const lines = words.map((_, i) =>
    Math.max(
      words.slice(0, i + 1).join(" ").length,
      words.slice(i + 1).join(" ").length,
    ),
  );
  return clamp(Math.min(...lines) * letter + 16 + BETWEEN, least, most);
}

/** The board where a place begins: "Seattle, Jun 12 to 15". */
function boardOf({ name, from, to }: Place, { sign }: Measures) {
  if (!name) return { label: "", dates: "", wide: 0, letters: 1 };
  const label = name.split(",")[0].trim();
  const [start, end] = [formatMonthDay(from), formatMonthDay(to)];
  const month = start.split(" ")[0];
  const dates =
    from === to ? start : `${start} to ${end.replace(`${month} `, "")}`;
  const full = label.length * sign.letter + 30;
  const wide = clamp(full, dates.length * 7.2 + 26, sign.most);
  return { label, dates, wide, letters: Math.min(1, wide / full) };
}

/** The building a plan walks to. In bed or getting ready, it's their stay. */
function buildingFor(stops: Stop[], index: number) {
  const own = planBuilding(stops[index].plan);
  if (own) return BUILDINGS[own];
  const stay = stops
    .slice(0, index)
    .findLast(({ plan, checkOut }) => plan.category === "lodging" && !checkOut);
  return BUILDINGS[(stay && planBuilding(stay.plan)) ?? "house"];
}

/** How far above the road the top of a plan's building is. */
function heightOf(stops: Stop[], index: number, size: Measures) {
  const { day } = buildingFor(stops, index);
  return Math.max(size.man, size.setback + day.height * size.shrink);
}

/** "7:30 to 10 PM", or only when it starts, where no end is known. */
function hours({ time, plan, checkOut }: Stop) {
  if (!time) return null;
  const from = formatTime(time);
  const end = checkOut || plan.category === "lodging" ? null : plan.end_time;
  if (!end || end === time) return from;
  const to = formatTime(end);
  const sameHalf = from.slice(-2) === to.slice(-2);
  return `${sameHalf ? from.slice(0, -3) : from} to ${to}`;
}

/**
 * The stop to open on: the day asked for, or else where she is now. Before
 * the trip that is its beginning, and afterwards its end.
 */
function openingAt(
  stops: Stop[],
  asked: string | undefined,
  current: Stop | null,
  today: string | undefined,
): number {
  if (current && (!asked || asked === today)) return stops.indexOf(current);
  const day = asked ?? today;
  if (!day) return 0;
  const from = stops.findIndex((stop) => stop.day >= day);
  if (from === -1) return Math.max(0, stops.length - 1);
  // On a day with nothing planned she is still where she was last.
  return asked || !from ? from : from - 1;
}

/**
 * The whole trip as one road through its places. She stands where she is now.
 * Sliding the strip of time takes everyone along; anyone can also be picked
 * up and put down further on, and wears what is planned there.
 */
export function TripPath({
  asked,
  days,
  places,
  walkers,
  looks,
  nowOnServer,
  trip,
  plans,
  timings,
  said,
  onDay,
}: {
  /** The day to open on, if someone asked for one. */
  asked: string | undefined;
  /** For a tap on the sign at the start of a day. */
  onDay: (day: string) => void;
  /** `plans` are the ones the first of the walkers goes to. */
  trip: DayFacts["trip"] & { id: string };
  plans: DayFacts["plans"];
  timings: DayFacts["timings"];
  /** What was said on the way, such as "checked in". */
  said: Said[];
  days: PathDay[];
  places: Place[];
  walkers: Walker[];
  looks: Looks;
  nowOnServer: Stamp | null;
}) {
  const [width, height] = useSize();
  const stillOpen = useStillOpen();
  const size = useMemo(() => measures(width, height), [width, height]);
  const stops = useMemo(() => days.flatMap((day) => day.stops), [days]);
  const now = useNow(nowOnServer);
  const calm = useReducedMotion();
  const openPlan = useOpenPlan();
  const startAdding = useStartAdding();

  const [floor, setFloor] = useState<number | null>(null);
  const foot = (floor ?? height - 140) - size.plate - size.road / 2 - 16 - 30;
  const shape = JSON.stringify(
    days.map(
      ({ day, place, stops: plans }): RouteDay => ({
        day,
        place,
        stops: plans.map((stop) => ({
          id: stop.id,
          rides: isRide(stop),
          wide: roomFor(nameOn(stop), size),
          long: nameOn(stop).length * size.letter + 22,
          tall: heightOf(stops, stops.indexOf(stop), size),
        })),
      }),
    ),
  );
  const hillAt = useCallback(
    (from: number): Hill => ({
      middle: width / 2,
      foot,
      from,
      ease: size.route.gap * 2,
    }),
    [width, foot, size],
  );
  /** How far ahead of the front a row at the top is: its roofs stay clear of
   * the houses in the picture. */
  const rise = useMemo(() => {
    const top = size.horizon + size.man * (size.phone ? 1.85 : 1.7);
    let ahead = 0;
    while (see(hillAt(0), { x: 0, y: ahead + 4 }).y >= top) ahead += 4;
    return ahead;
  }, [hillAt, size]);
  const boards = useMemo(
    () => places.map((place) => boardOf(place, size)),
    [places, size],
  );
  const route = useMemo(() => {
    const trip: RouteDay[] = JSON.parse(shape);
    const sizes: Sizes = {
      ...size.route,
      // The drawing has some air above the hair.
      man: size.man * 0.97,
      sign: { ...size.sign, places: boards.map(({ wide }) => wide) },
      plate: {
        tall: PLATE.tall + size.road / 2 + 3,
        line: PLATE.line,
        room: size.clear,
        most: size.widest,
      },
    };
    const plain = layRoute(trip, sizes);
    // A short trip takes the room there is.
    const more = clamp(rise / Math.max(1, -(plain.rows.at(-1) ?? 0)), 1, 1.35);
    return more === 1
      ? plain
      : layRoute(trip, {
          ...sizes,
          gap: size.route.gap * more,
          legGap: size.route.legGap * more,
        });
  }, [shape, size, boards, rise]);

  const lands = useMemo(
    () => places.map(({ scene }) => LANDS[scene]),
    [places],
  );
  /** Every plan with the building at the end of its path, or its ride. */
  const spots = useMemo(
    () =>
      route.cells.flatMap((cell) => {
        if (cell.kind !== "stop") return [];
        const stop = stops[cell.stop];
        const found = buildingFor(stops, cell.stop);
        const snowy = places[cell.place].scene.startsWith("snowy");
        const image = snowy ? found.snow : found.day;
        const across = image.width * size.shrink;
        const ride = isRide(stop)
          ? pickPicture(planPictures(stop.plan), RIDES)
          : null;
        // Where a ride has the room, it waits outside its station.
        const both = cell.wide > across * 1.9;
        const aside = ride ? across * 0.5 : 0;
        return [
          {
            ...cell,
            ride: ride && {
              image: ride.image,
              height: size.man * ride.tall,
              across:
                (ride.image.width / ride.image.height) * size.man * ride.tall,
              x: cell.x + (both ? aside : 0),
            },
            building:
              ride && !both
                ? null
                : {
                    image,
                    across,
                    height: image.height * size.shrink,
                    x: cell.x - aside,
                    door: cell.x - aside + (found.door.x - 0.5) * across,
                  },
          },
        ];
      }),
    [stops, places, route, size],
  );

  /** For each stop, how far off its turn-off each person stands. */
  const besides = useMemo(() => {
    const blocks = route.cells.map((cell) => {
      const spot = spots.find(
        ({ stop }) => cell.kind === "stop" && cell.stop === stop,
      );
      const drawn = spot
        ? [spot.building, spot.ride].flatMap((one) => {
            if (!one) return [];
            return [one.x - one.across / 2, one.x + one.across / 2];
          })
        : [-1, 1].map(
            (side) =>
              cell.x + side * (cell.kind === "open" ? 24 : cell.least / 2),
          );
      return {
        row: route.rows.findIndex((ahead) => Math.abs(ahead - cell.y) < 9),
        from: Math.min(...drawn),
        to: Math.max(...drawn),
      };
    });
    const room = {
      count: walkers.length,
      wide: size.man * 0.31,
      edge: width / 2 - 6,
    };
    const offs: number[][] = [];
    for (const [index, cell] of route.cells.entries()) {
      // Without any plans they stand by the place for the first one.
      const at = cell.kind === "stop" ? cell.stop : stops.length ? null : 0;
      if (at === null || cell.kind === "day" || cell.kind === "place") continue;
      const from =
        cell.kind === "stop" ? cell.x : onRoad(route, alongAt(route, 0)).x;
      offs[at] ??= besideOf(blocks[index], blocks, room).map((x) => x - from);
    }
    return offs;
  }, [route, spots, stops, walkers.length, size, width]);

  const slabs = useMemo(() => {
    const half = size.road;
    const paths = spots.flatMap(({ y, building }) => {
      if (!building) return [];
      const to = { x: building.door, y: y + size.setback };
      const from = { x: to.x - 5, y: y + half * 0.4 };
      const line = Array.from({ length: 9 }, (_, i) => ({
        x: mix(from.x, to.x, (i / 8) ** 2),
        y: mix(from.y, to.y, i / 8),
      }));
      return slabsOn(line, { half: half * 0.52, step: half * 0.62 });
    });
    return {
      road: route.roads.flatMap((road) =>
        slabsOn(road, { half, step: size.step }),
      ),
      bed: route.roads.flatMap((road) =>
        slabsOn(road, { half: half * 1.32, step: size.step * 1.05 }),
      ),
      paths,
    };
  }, [route, spots, size]);
  const trees = useMemo(
    () =>
      treesFor(route, lands, {
        width,
        tall: size.tree,
        back: size.setback + 12,
      }),
    [route, lands, width, size],
  );

  // One can scroll until the last row is in front. A short trip hangs from the
  // top, with room below it for what is still to come.
  const last = route.rows.at(-1) ?? 0;
  const reach = Math.max(0, -rise - last);
  /** What one sees after scrolling so far: at first the first row on top. */
  const hillFor = useCallback(
    (scrolled: number) => hillAt(-rise - scrolled),
    [hillAt, rise],
  );

  const where = useMemo(
    () => now && whereInDay({ trip, plans, timings, said, now: stampOf(now) }),
    [now, trip, plans, timings, said],
  );
  const current = stopNow(stops, where, now);
  /** The plan to leave for next, by when, and in the evening tomorrow's. */
  const leaving = where?.next?.leaveAt
    ? {
        stop: stopFor(stops, where.next.plan.id),
        at: where.next.leaveAt.slice(11),
      }
    : null;
  // Of two plans at the same time, the one she goes to.
  const hers = (at: number) => walkers[0]?.at[at] ?? at;
  const today = now?.today;
  const start = hers(openingAt(stops, asked, current, today));
  /** Where the clock is, on one of the trip's days. */
  const present =
    now && days.some(({ day }) => day === now.today)
      ? hers(openingAt(stops, undefined, current, now.today))
      : null;
  /** Where the strip of time is, in stops: 1.5 is halfway to the third. */
  const time = useRef(start);
  /** Whoever was put somewhere else by hand. */
  const own = useRef<Record<string, number>>({});
  const [here, setHere] = useState(start);
  const [dressed, setDressed] = useState<Record<string, number>>({});
  const [held, setHeld] = useState<string | null>(null);

  const scroller = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const strip = useRef<StripHandle>(null);
  const nodes = useRef(new Map<string, HTMLElement>());
  const keep = (key: string) => (node: HTMLElement | null) => {
    if (node) nodes.current.set(key, node);
    else nodes.current.delete(key);
  };
  const files = places.map(({ scene }) => sceneFiles(scene));
  const pictures = useRef<(HTMLImageElement | undefined)[]>([]);

  useLayoutEffect(() => {
    const box = dock.current?.getBoundingClientRect();
    if (box && height) setFloor(Math.round(box.top));
  }, [height]);

  /** Where someone is along the trip, by hand or by the strip of time. */
  const placeOf = useCallback((walker: Walker) => {
    const by = own.current[walker.id];
    if (by !== undefined) return by;
    const [low, high] = [Math.floor(time.current), Math.ceil(time.current)];
    return mix(
      walker.at[low] ?? low,
      walker.at[high] ?? high,
      time.current - low,
    );
  }, []);

  /** Who is carried along the road, and how far they are back beside it. */
  const carried = useRef<{ id: string; back: number } | null>(null);
  /** On the ground: beside the picture of what they are at. */
  const standsAt = useCallback(
    (walker: Walker, index: number) => {
      const at = placeOf(walker);
      const point = onRoad(route, alongAt(route, at));
      const [low, high] = [Math.floor(at), Math.ceil(at)].map(
        (stop) => besides[stop]?.[index] ?? 0,
      );
      const back = carried.current?.id === walker.id ? carried.current.back : 1;
      return { x: point.x + mix(low, high, at % 1) * back, y: point.y };
    },
    [route, besides, placeOf],
  );

  const draw = useCallback(() => {
    const paper = canvas.current;
    const ctx = paper?.getContext("2d");
    const box = scroller.current;
    if (!paper || !ctx || !box) return;
    const dots = Math.min(2, window.devicePixelRatio || 1);
    if (paper.width !== width * dots || paper.height !== height * dots) {
      paper.width = width * dots;
      paper.height = height * dots;
    }
    ctx.setTransform(dots, 0, 0, dots, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const hill = hillFor(box.scrollTop);
    const { horizon, phone } = size;
    paint(ctx, {
      width,
      height,
      horizon,
      hill,
      route,
      lands,
      pictures: pictures.current,
      ...slabs,
      trees,
      big: !phone,
    });

    // One sky at a time: that of the next place, once the ground of the last
    // one has gone behind the horizon.
    for (const place of route.places.keys()) {
      const left = route.places[place - 1];
      const ends = left && see(hill, { x: 0, y: left.from }).y;
      nodes.current
        .get(`sky-${place}`)
        ?.toggleAttribute("data-on", !left || ends <= horizon + 60);
    }

    const put = (
      key: string,
      at: { x: number; y: number },
      { front = 0, by = 0, least = 0, low = LOW } = {},
    ) => {
      const node = nodes.current.get(key);
      if (!node) return;
      const seen = see(hill, at);
      const there =
        share(seen.y, horizon + 34, horizon + 104) *
        (1 - share(seen.y, foot + low, foot + low + FADE));
      const gone = there < 0.03 || seen.y > height + 200;
      node.style.visibility = gone ? "hidden" : "visible";
      if (gone) return;
      const scale = Math.max(least, seen.scale);
      node.style.transform = `translate3d(${seen.x.toFixed(1)}px, ${(seen.y + by * seen.scale).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      node.style.opacity = there.toFixed(2);
      node.style.zIndex = String(Math.round(seen.y) + front);
    };
    for (const { stop, x, y, building, ride } of spots) {
      if (building) {
        put(`thing-${stop}`, { x: building.x, y: y + size.setback - 3 });
      }
      if (ride) put(`ride-${stop}`, { x: ride.x, y: y - 2 });
      put(
        `plate-${stop}`,
        { x, y },
        { front: 2000, by: size.road / 2 + 3, least: 0.93, low: 24 },
      );
    }
    for (const [index, cell] of route.cells.entries()) {
      if (cell.kind === "stop") continue;
      put(
        `sign-${index}`,
        { x: cell.x, y: cell.y + size.road * 0.6 },
        { least: 0.9 },
      );
    }
    const stands = walkers.map(standsAt);
    const apart = held ? stands : makeRoom(stands, size.man * 0.29);
    for (const [index, { id }] of walkers.entries()) {
      const { x, y } = apart[index];
      put(
        `walker-${id}`,
        { x, y: y - 1 },
        { front: 2001 + (held === id ? 500 : 0) },
      );
    }
  }, [
    width,
    height,
    hillFor,
    foot,
    size,
    route,
    lands,
    slabs,
    trees,
    spots,
    walkers,
    standsAt,
    held,
  ]);
  useLayoutEffect(draw);

  const sources = files.map((file) =>
    size.phone ? file.phone : file.computer,
  );
  const wanted = sources.join(" ");
  useEffect(() => {
    let live = true;
    pictures.current = wanted.split(" ").map((src) => {
      const image = new Image();
      image.onload = () => live && draw();
      image.src = src;
      return image;
    });
    // The trees are drawn pictures as well, and arrive a moment later.
    const again = [60, 400].map((ms) => setTimeout(draw, ms));
    return () => {
      live = false;
      again.forEach(clearTimeout);
    };
  }, [wanted, draw]);

  /** What everyone has on changes as they pass a plan with another look. */
  const dress = useCallback(() => {
    setDressed((before) => {
      const after = Object.fromEntries(
        walkers.map((walker) => [walker.id, Math.round(placeOf(walker))]),
      );
      return walkers.every(({ id }) => before[id] === after[id])
        ? before
        : after;
    });
  }, [walkers, placeOf]);

  /**
   * How far to scroll for a place on the road: what comes next is in sight
   * below it, and what was before above it, where there is room for that.
   */
  const topAt = useCallback(
    (y: number) => {
      const { rows } = route;
      const row = rows.findLastIndex((ahead) => ahead >= y - 12);
      const frontAt = (at: number) => {
        const before = rows[at - 1] ?? Infinity;
        const next = rows[at + 1] ?? -Infinity;
        return Math.max(rows[at] - rise, Math.min(before - rise, next));
      };
      const front = mix(
        frontAt(row),
        frontAt(Math.min(rows.length - 1, row + 1)),
        share(y, rows[row], rows[row + 1] ?? -Infinity),
      );
      return clamp(-rise - front, 0, reach);
    },
    [route, reach, rise],
  );
  const topOf = useCallback(
    (at: number) => topAt(onRoad(route, alongAt(route, at)).y),
    [topAt, route],
  );

  const gliding = useRef(0);
  /** A hand has the road: how far it was pulled, and whether onwards. */
  const byHand = useRef<{ from: number; on: boolean } | null>(null);
  const glideTo = useCallback(
    (top: number, how: "glide" | "jump") => {
      cancelAnimationFrame(gliding.current);
      byHand.current = null;
      const box = scroller.current;
      if (!box) return;
      const next = (step: () => void) => {
        gliding.current = requestAnimationFrame(step);
      };
      glide(box, top, next, calm ? "jump" : how);
    },
    [calm],
  );
  const follow = useCallback(
    (at: number, how: "glide" | "jump") => glideTo(topOf(at), how),
    [glideTo, topOf],
  );
  useEffect(() => () => cancelAnimationFrame(gliding.current), []);

  // It opens on where she is, also once the browser knows the time.
  // Coming back to the page finds everyone where they were.
  const settled = useRef<{ key: string; road: string; stops: Stop[] }>(null);
  const awake = useRef(false);
  useLayoutEffect(
    () => () => {
      awake.current = false;
    },
    [],
  );
  useLayoutEffect(() => {
    const key = `${asked}|${current?.id}|${today}|${width}x${height}`;
    const road = `${reach}|${stops.map(({ id }) => id)}`;
    const last = settled.current;
    if (last?.key === key && last.road === road && awake.current) return;
    settled.current = { key, road, stops };
    awake.current = true;
    let added: Stop[] = [];
    if (last?.key !== key) {
      time.current = start;
    } else if (last.road !== road) {
      // A change made the road longer or shorter: they stay at their plan.
      const stood = last.stops[Math.round(time.current)];
      const again = stops.findIndex(({ id }) => id === stood?.id);
      const onDay = stops.findIndex(({ day }) => stood && day >= stood.day);
      time.current =
        again !== -1 ? again : onDay !== -1 ? onDay : stops.length - 1;
      added = stops.filter(({ id }) => !last.stops.some((s) => s.id === id));
    }
    if (last?.key !== key || last.road !== road) {
      own.current = {};
      setHere(time.current);
    }
    strip.current?.slideTo(time.current, "instant");
    follow(time.current, "jump");
    dress();
    draw();
    // They walk to a plan that was just added.
    if (added.length && added.every(({ plan }) => plan === added[0].plan)) {
      strip.current?.slideTo(
        stops.indexOf(added[0]),
        calm ? "instant" : "smooth",
      );
    }
  }, [
    start,
    asked,
    current?.id,
    today,
    width,
    height,
    reach,
    stops,
    follow,
    dress,
    draw,
    calm,
  ]);

  // The plus and the other pages go by the day kept. Opened again, the path can
  // stand on another one than was looked at last, somewhere else.
  useEffect(() => {
    const { day: kept } = keptIn(trip.id);
    if (!kept || !today) return;
    const on = [asked, today].find((day) =>
      days.some((one) => one.day === day),
    );
    const day = dayStoodOn(stops, time.current, { at: start, on });
    if (day && day !== kept) keepPlace(trip.id, { day });
  }, [asked, today, days, stops, start, trip.id]);

  const carrying = useRef(false);
  /** Everyone goes along to a place in the trip. */
  const moveTo = useCallback(
    (at: number) => {
      time.current = at;
      setHere(Math.round(at));
      dress();
      draw();
      const day = stops[Math.round(at)]?.day;
      if (day) keepPlace(trip.id, { look: "path", days: "all", day });
    },
    [dress, draw, stops, trip.id],
  );
  /** Ends the wait for a pulled road to lie still, and the walk after it. */
  const pulling = useRef<(() => void) | null>(null);
  const slid = useCallback(
    (at: number) => {
      if (pulling.current || Math.abs(at - time.current) < 0.002) return;
      if (!carrying.current) {
        own.current = {};
        // Whoever pulled the road has it where they want it.
        if (!byHand.current) follow(at, "glide");
      }
      moveTo(at);
    },
    [follow, moveTo],
  );
  useEffect(() => () => pulling.current?.(), []);
  /** Takes hold of the road, and stops it from gliding on by itself. */
  const grab = () => {
    cancelAnimationFrame(gliding.current);
    byHand.current = { from: scroller.current?.scrollTop ?? 0, on: true };
  };
  /** The strip of time has the say again. */
  const letGo = () => {
    byHand.current = null;
    if (!pulling.current) return;
    pulling.current();
    pulling.current = null;
    moveTo(Math.round(time.current));
  };
  /** The stretch of a pulled road where one can see them. */
  const inSight = (scrolled: number) => {
    const { gap } = size.route;
    const front = -rise - scrolled;
    return stretchOf(route, front - gap * 0.2, front + rise + gap * 0.1);
  };
  const touching = useRef(false);
  /**
   * Once a pulled road lies still, and no finger is on it, they come to rest
   * at the nearest plan that is in sight. Among days without plans there may be
   * none: then the road goes on with them, the way it was pulled.
   */
  const restSoon = ({ from: at, on }: { from: number; on: boolean }) => {
    pulling.current?.();
    let frame = 0;
    const wait = setTimeout(() => {
      if (touching.current) return;
      const from = time.current;
      const [first, last] = inSight(at).map((far) => atAlong(route, far));
      const some = Math.ceil(first) <= Math.floor(last);
      const to = some
        ? clamp(Math.round(from), Math.ceil(first), Math.floor(last))
        : on
          ? Math.ceil(from)
          : Math.floor(from);
      if (!some) follow(to, "glide");
      let begun: number | undefined;
      const walk = (now: number) => {
        begun ??= now;
        const t = calm ? 1 : share(now, begun, begun + 220);
        moveTo(mix(from, to, t * (2 - t)));
        strip.current?.slideTo(time.current, "instant");
        if (t < 1) frame = requestAnimationFrame(walk);
        else pulling.current = null;
      };
      frame = requestAnimationFrame(walk);
    }, 160);
    pulling.current = () => {
      clearTimeout(wait);
      cancelAnimationFrame(frame);
    };
  };
  const fingerUp = ({ touches }: TouchEvent) => {
    touching.current = touches.length > 0;
    if (pulling.current && byHand.current) restSoon(byHand.current);
  };
  /** The strip goes along with a road that is pulled, as the road does with it. */
  const pulled = () => {
    const hold = byHand.current;
    const box = scroller.current;
    if (!hold || !box || hand.current || !stops.length) return;
    const from = clamp(box.scrollTop, 0, reach);
    const by = from - hold.from;
    if (Math.abs(by) < 0.5) return;
    const length = alongAt(route, stops.length - 1);
    const far = pulledTo(
      { far: alongAt(route, time.current), length },
      { from: hold.from, reach, by },
    );
    hold.from = from;
    hold.on = by > 0;
    own.current = {};
    restSoon(hold);
    moveTo(atAlong(route, clamp(far, ...inSight(from))));
    strip.current?.slideTo(time.current, "instant");
  };

  /** The next day the road leads to, until the last one is in sight. */
  const [ahead, setAhead] = useState<{ day: number; y: number }>();
  const signs = useMemo(
    () =>
      route.cells.flatMap((cell) =>
        cell.kind === "day" ? [{ day: cell.day, y: cell.y }] : [],
      ),
    [route],
  );
  const look = useCallback(() => {
    const box = scroller.current;
    if (!box) return;
    const hill = hillFor(box.scrollTop);
    const down = signs.map(({ y }) => see(hill, { x: 0, y }).y);
    // A sign further down than this fades away behind the strip.
    setAhead(
      signs[namedNext(down, { read: foot + 60, seen: foot + LOW + FADE / 2 })],
    );
  }, [hillFor, signs, foot]);
  useLayoutEffect(look, [look]);
  /** They walk to its first plan; a day without any is only shown. */
  const goAhead = ({ day, y }: { day: number; y: number }) => {
    const index = stops.findIndex((stop) => stop.day === days[day].day);
    letGo();
    own.current = {};
    if (index !== -1) {
      strip.current?.slideTo(index, calm ? "instant" : "smooth");
    }
    glideTo(topAt(y), "glide");
  };
  /** Whether she looked or walked away from where the clock is. */
  const [away, setAway] = useState(false);
  const looked = () => {
    if (present === null) return;
    const top = scroller.current?.scrollTop ?? 0;
    setAway(
      Math.abs(time.current - present) > 0.5 ||
        Object.keys(own.current).length > 0 ||
        Math.abs(top - topOf(present)) > size.route.gap,
    );
  };
  const comeBack = () => {
    if (present === null) return;
    own.current = {};
    strip.current?.slideTo(present, calm ? "instant" : "smooth");
    follow(present, "glide");
    dress();
    draw();
    setAway(false);
  };

  const goTo = (index: number) => {
    letGo();
    if (index !== here) {
      strip.current?.slideTo(index, calm ? "instant" : "smooth");
    }
  };
  /** One tap opens a plan, and they walk there meanwhile. */
  const visit = (index: number) => {
    goTo(index);
    openPlan(stops[index].plan.id);
  };

  // Picking someone up and walking them along the road.
  const hand = useRef<{
    id: string;
    dx: number;
    dy: number;
    x: number;
    y: number;
    moved: boolean;
    frame: number;
  } | null>(null);
  const carry = () => {
    const now = hand.current;
    const box = scroller.current;
    if (!now || !box) return;
    // Held near the top or the foot of the ground, the ground moves along.
    const [top, bottom] = [size.horizon + 110, foot];
    const pull =
      now.y + now.dy < top
        ? now.y + now.dy - top
        : now.y + now.dy > bottom
          ? now.y + now.dy - bottom
          : 0;
    // The strip waits until they are put down, and over it the road does too:
    // so they can be put on the picture one aimed for.
    if (now.moved && (strip.current?.mark(now) ?? null) === null) {
      if (pull) box.scrollTop += clamp(pull / 16, -6, 6);
      const ground = under(hillFor(box.scrollTop), {
        x: now.x + now.dx,
        // Not up into the haze, where nobody could see them.
        y: Math.max(now.y + now.dy, top),
      });
      const at = nearestAt(route, ground);
      const before = own.current[now.id] ?? at;
      own.current[now.id] = calm ? at : mix(before, at, 0.35);
      dress();
      draw();
    }
    now.frame = requestAnimationFrame(carry);
  };
  const lift = (event: PointerEvent<HTMLElement>, walker: Walker) => {
    if (event.button) return;
    const box = scroller.current;
    if (!box) return;
    const feet = see(
      hillFor(box.scrollTop),
      standsAt(walker, walkers.indexOf(walker)),
    );
    event.currentTarget.setPointerCapture(event.pointerId);
    hand.current = {
      id: walker.id,
      dx: feet.x - event.clientX,
      dy: feet.y - event.clientY,
      x: event.clientX,
      y: event.clientY,
      moved: false,
      frame: requestAnimationFrame(carry),
    };
  };
  const pull = (event: PointerEvent<HTMLElement>) => {
    const now = hand.current;
    if (!now) return;
    if (
      !now.moved &&
      Math.hypot(event.clientX - now.x, event.clientY - now.y) < 6
    )
      return;
    if (!now.moved) {
      now.moved = true;
      letGo();
      carrying.current = true;
      carried.current = { id: now.id, back: 0 };
      setHeld(now.id);
      const walker = walkers.find(({ id }) => id === now.id);
      if (walker) own.current[now.id] = placeOf(walker);
    }
    now.x = event.clientX;
    now.y = event.clientY;
  };
  const drop = () => {
    const now = hand.current;
    hand.current = null;
    if (!now) return;
    cancelAnimationFrame(now.frame);
    if (!now.moved) return;
    // They go to the plan whose picture they were put on, or else come to rest
    // at the one they are nearest to.
    const picture = strip.current?.mark(now) ?? -1;
    strip.current?.mark(null);
    const from = own.current[now.id];
    const to = picture >= 0 ? picture : Math.round(from);
    const stood = time.current;
    // The haze or the strip would hide the plan they were put at.
    const hill = hillFor(scroller.current?.scrollTop ?? 0);
    const { y } = see(hill, onRoad(route, alongAt(route, to)));
    if (y < size.horizon + 104 || y > foot + 24) follow(to, "glide");
    let begun: number | undefined;
    const settle = (time: number) => {
      begun ??= time;
      const t = calm ? 1 : share(time, begun, begun + 220);
      const eased = t * (2 - t);
      own.current[now.id] = mix(from, to, eased);
      carried.current = { id: now.id, back: eased };
      if (walkers.length === 1) {
        strip.current?.slideTo(mix(stood, to, eased), "instant");
      }
      dress();
      draw();
      if (t < 1) requestAnimationFrame(settle);
      else {
        carrying.current = false;
        carried.current = null;
        setHeld(null);
        looked();
      }
    };
    requestAnimationFrame(settle);
  };
  const tapped = useRef(false);

  const nowAt = useMemo(() => {
    if (!now) return null;
    const minutes = (stop: Stop) =>
      stop.day < now.today
        ? -1
        : stop.day > now.today
          ? 1e9
          : stop.time
            ? minutesOf(stop.time)
            : null;
    const after = stops.findIndex(
      (stop) => (minutes(stop) ?? -1) > now.minutes,
    );
    if (after <= 0) return null;
    const [from, to] = [minutes(stops[after - 1]), minutes(stops[after])];
    const between =
      from !== null && from >= 0 && to !== null && to < 1e9
        ? (now.minutes - from) / (to - from)
        : 0.5;
    // On the strip she is at the same plans as on the road.
    const her = (at: number) => walkers[0]?.at[at] ?? at;
    return mix(her(after - 1), her(after), between);
  }, [now, stops, walkers]);

  const lifted = horizonAt(width, height) - size.horizon;
  const busy = new Set(
    walkers.map(({ id, at }) => dressed[id] ?? at[here] ?? here),
  );
  return (
    <div className={styles.stage} style={{ background: lands[0].near }}>
      <div
        ref={scroller}
        className={styles.scroller}
        onScroll={() => {
          pulled();
          draw();
          look();
          looked();
        }}
        onPointerDown={grab}
        onTouchStart={() => {
          touching.current = true;
        }}
        onTouchEnd={fingerUp}
        onTouchCancel={fingerUp}
        onWheel={() => {
          if (!byHand.current) grab();
        }}
        data-held={held ? "" : undefined}
      >
        <div style={{ height: height + reach }}>
          <div className={styles.scene} style={{ height }}>
            {places.map(({ name }, place) => (
              <picture key={`${name}-${files[place].phone}`}>
                <source
                  media="(min-width: 768px)"
                  srcSet={files[place].computer}
                />
                <img
                  ref={keep(`sky-${place}`)}
                  src={files[place].phone}
                  alt=""
                  aria-hidden
                  draggable={false}
                  className={styles.sky}
                  style={{ top: -lifted }}
                />
              </picture>
            ))}
            <canvas ref={canvas} aria-hidden className={styles.ground} />

            {route.cells.map((cell, index) => {
              if (cell.kind === "stop") return null;
              if (cell.kind === "open") {
                const { day } = days[cell.day];
                return (
                  <div
                    key={`open-${day}`}
                    ref={keep(`sign-${index}`)}
                    className={styles.at}
                  >
                    <button
                      type="button"
                      aria-label={`Add a plan on ${formatWeekday(day)}, ${formatMonthDay(day)}`}
                      className={styles.open}
                      onClick={() => startAdding({ day })}
                    >
                      <Plus className="size-5" aria-hidden />
                    </button>
                  </div>
                );
              }
              const day = cell.kind === "day" ? days[cell.day].day : null;
              const today = day !== null && day === now?.today;
              return (
                <div
                  key={`${cell.kind}-${cell.kind === "place" ? cell.place : cell.day}`}
                  ref={keep(`sign-${index}`)}
                  className={styles.at}
                >
                  <div className={styles.sign} data-kind={cell.kind}>
                    {day === null ? (
                      <>
                        <h2
                          className="font-display text-2xl"
                          style={{
                            fontSize: `${1.5 * boards[cell.place].letters}rem`,
                          }}
                        >
                          {boards[cell.place].label}
                        </h2>
                        <p>{boards[cell.place].dates}</p>
                      </>
                    ) : (
                      <>
                        <h3 className="font-display text-2xl">
                          <button
                            type="button"
                            aria-label={`Open ${formatWeekday(day)}, ${formatMonthDay(day)}`}
                            className={styles.toDay}
                            onClick={() => onDay(day)}
                          >
                            {size.phone
                              ? formatWeekday(day).slice(0, 3)
                              : formatWeekday(day)}
                            <ChevronRight aria-hidden />
                          </button>
                        </h3>
                        <p data-today={today ? "" : undefined}>
                          {today ? "Today" : formatMonthDay(day)}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              );
            })}

            {spots.map(({ stop: index, building, ride, wide }) => {
              const stop = stops[index];
              const maybe = stop.plan.status === "idea";
              const room = Math.min(wide - BETWEEN, size.widest);
              const when = stop.time
                ? formatTime(stop.time)
                : partOfDay(stop.plan);
              const leave = leaving?.stop === stop && leaving.at;
              const skipped = stop.plan.status === "skipped";
              const over = isOver(stop, plans, now);
              // A stay stands there twice, and says it where they check in.
              const open = !over && !stop.checkOut && stillOpen[stop.plan.id];
              return (
                <div key={stop.id}>
                  {[
                    building && { ...building, kind: "thing" },
                    ride && { ...ride, kind: "ride" },
                  ].map(
                    (drawn) =>
                      drawn && (
                        <div
                          key={drawn.kind}
                          ref={keep(`${drawn.kind}-${index}`)}
                          data-open-plan={stop.plan.id}
                          className={styles.at}
                        >
                          <button
                            type="button"
                            onClick={() => visit(index)}
                            className={styles.thing}
                            data-over={over ? "" : undefined}
                            data-skipped={skipped ? "" : undefined}
                            style={{ height: drawn.height }}
                            // One of the two is enough to reach the plan.
                            tabIndex={
                              ride && drawn.kind === "thing" ? -1 : undefined
                            }
                            aria-hidden={
                              (ride && drawn.kind === "thing") || undefined
                            }
                            aria-label={[
                              skipped && "Skipped",
                              stop.name,
                              formatWeekday(stop.day),
                              hours(stop),
                              open ? open.words : null,
                            ]
                              .filter(Boolean)
                              .join(", ")}
                          >
                            <span className={styles.shadow} aria-hidden />
                            <PhotoInstead
                              planId={
                                drawn.kind === "ride" && building
                                  ? ""
                                  : stop.plan.id
                              }
                              className={styles.print}
                            >
                              {/* biome-ignore lint/performance/noImgElement: a small picture that is already the right size */}
                              <img
                                src={drawn.image.src}
                                width={drawn.image.width}
                                height={drawn.image.height}
                                alt=""
                                draggable={false}
                              />
                            </PhotoInstead>
                          </button>
                        </div>
                      ),
                  )}
                  <div
                    ref={keep(`plate-${index}`)}
                    data-open-plan={stop.plan.id}
                    className={styles.at}
                  >
                    {/* The picture says the same to a keyboard or a reader. */}
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-hidden
                      onClick={() => visit(index)}
                      className={styles.plate}
                      data-here={busy.has(index) ? "" : undefined}
                      data-maybe={maybe ? "" : undefined}
                      data-over={skipped || over ? "" : undefined}
                      style={{ "--wide": `${room}px` } as CSSProperties}
                    >
                      {leave ? (
                        <span className={styles.leave}>
                          Leave {formatTime(leave)}
                        </span>
                      ) : (
                        when && <span className={styles.when}>{when}</span>
                      )}
                      <span className={styles.name}>{nameOn(stop)}</span>
                      {open && (
                        <OpenMark
                          words={open.words}
                          className="absolute -top-2.5 -right-2.5"
                        />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}

            {walkers.map((walker) => {
              const at = dressed[walker.id] ?? walker.at[here] ?? here;
              const stop: Stop | undefined = stops[at];
              const wornId = walker.wears[at];
              const worn = wornId ? looks[wornId] : undefined;
              return (
                <div
                  key={walker.id}
                  ref={keep(`walker-${walker.id}`)}
                  className={styles.at}
                >
                  <button
                    type="button"
                    className={styles.walker}
                    data-held={held === walker.id ? "" : undefined}
                    style={{ height: size.man }}
                    aria-label={[
                      `${walker.name}${stop ? ` at ${stop.name}` : ""}${worn ? `, wearing ${worn.name}` : ""}.`,
                      stops.length > 1 &&
                        "Drag along the path, or use the arrow keys.",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onPointerDown={(event) => {
                      tapped.current = true;
                      lift(event, walker);
                    }}
                    onPointerMove={(event) => {
                      pull(event);
                      if (hand.current?.moved) tapped.current = false;
                    }}
                    onPointerUp={drop}
                    onPointerCancel={drop}
                    onKeyDown={({ key }) => {
                      const by =
                        key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0;
                      if (!by) return;
                      strip.current?.slideTo(
                        clamp(here + by, 0, stops.length - 1),
                        calm ? "instant" : "smooth",
                      );
                    }}
                    onClick={({ detail }) => {
                      // A drag ends in a click too, the Enter key has none.
                      if (detail > 0 && !tapped.current) return;
                      // They stand for the plan they are at, like all of it.
                      if (stop) openPlan(stop.plan.id);
                    }}
                  >
                    <span className={styles.shadow} aria-hidden />
                    <span
                      key={wornId ?? "none"}
                      className={styles.outfit}
                      data-still={calm ? "" : undefined}
                    >
                      <OutfitFigure
                        pieces={
                          worn?.pieces.length ? worn.pieces : BASE_CLOTHES
                        }
                        styling={worn?.styling}
                        figure={walker.figure}
                        label=""
                      />
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div
        ref={dock}
        className={styles.dock}
        onPointerDownCapture={letGo}
        onWheelCapture={letGo}
      >
        {ahead !== undefined && (
          <button
            type="button"
            className={styles.ahead}
            onClick={() => goAhead(ahead)}
          >
            <ArrowDown className="size-4.5" strokeWidth={2.6} aria-hidden />
            <span className="sr-only">Go on to </span>
            {formatWeekday(days[ahead.day].day)}
          </button>
        )}
        {present !== null && away && (
          <button type="button" className={styles.back} onClick={comeBack}>
            Now
          </button>
        )}
        {stops.length > 0 && (
          <TimeStrip
            handle={strip}
            startAt={start}
            now={nowAt}
            onSlide={slid}
            marker={
              walkers[0] && (
                <OutfitFigure
                  pieces={
                    // One with nothing on yet still walks in something.
                    looks[walkers[0].wears[start] ?? ""]?.pieces.length
                      ? looks[walkers[0].wears[start] ?? ""].pieces
                      : BASE_CLOTHES
                  }
                  styling={looks[walkers[0].wears[start] ?? ""]?.styling}
                  figure={walkers[0].figure}
                  label=""
                />
              )
            }
            onPick={(id) => {
              visit(stops.findIndex((stop) => stop.id === id));
            }}
            days={days.map(({ day, stops: onDay }) => ({
              day,
              name: `${formatWeekday(day).slice(0, 3)} ${Number(day.slice(8))}`,
              today: day === now?.today,
              items: onDay.map((stop) => {
                const spot = spots.find(
                  ({ stop: index }) => stops[index] === stop,
                );
                const image = (spot?.ride ?? spot?.building)?.image;
                return {
                  id: stop.id,
                  planId: stop.plan.id,
                  name: stop.name,
                  hour: stop.time
                    ? formatTime(stop.time)
                    : partOfDay(stop.plan),
                  maybe: stop.plan.status === "idea",
                  over: isOver(stop, plans, now),
                  picture: image && (
                    <PhotoInstead
                      planId={stop.plan.id}
                      className={styles.stamp}
                    >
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
              }),
            }))}
          />
        )}
      </div>
    </div>
  );
}
