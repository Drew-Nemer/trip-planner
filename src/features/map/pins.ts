/**
 * Which pins stand on the map at a certain height, and which of them have the
 * room to say their name. Places too close together share one pin, so nothing
 * is hidden under something else.
 */
import { isReturn } from "@/features/itinerary/kinds";
import { onWorld, type Spot, worldAt } from "./project";
import type { Halt } from "./track";

/** A halt with its place in the route, or null for an idea beside it. */
export type Numbered = Halt & { index: number | null };

export type Pin = {
  key: string;
  spot: Spot;
  /** In the order they are at them. The first gives the pin its picture. */
  halts: Numbered[];
  /** Where they are staying, or home. */
  isBase: boolean;
  /** All of it is only an idea. */
  isMaybe: boolean;
};

/** Two addresses this close, on the flat map, are one place: some 40 m. */
const SAME = 1e-6;

const isBaseHalt = ({ base, stop }: Halt) =>
  base !== null || stop?.plan.category === "lodging";

const isIdea = ({ stop }: Halt) => stop?.plan.status === "idea";

/** The places of the route and of the ideas beside it, each of them once. */
export function placesOf(route: Halt[], ideas: Halt[] = []): Pin[] {
  const pins: Pin[] = [];
  const all: Numbered[] = [
    ...route.map((halt, index) => ({ ...halt, index })),
    ...ideas.map((halt) => ({ ...halt, index: null })),
  ];
  for (const halt of all) {
    if (!halt.point) continue;
    const spot = onWorld(halt.point);
    const same = pins.find((pin) => isSame(pin.spot, spot));
    if (same) same.halts.push(halt);
    else
      pins.push({
        key: halt.stop?.plan.id ?? halt.base?.planId ?? "home",
        spot,
        halts: [halt],
        isBase: false,
        isMaybe: false,
      });
  }
  return pins.map((pin) => ({
    ...pin,
    isBase: pin.halts.some(isBaseHalt),
    isMaybe: pin.halts.every(isIdea),
  }));
}

const isSame = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y) < SAME;

/** Ideas come after everything that is planned. */
const rank = ({ index }: Numbered) => index ?? Infinity;
const inOrder = (a: Numbered, b: Numbered) =>
  rank(a) === rank(b) ? 0 : rank(a) - rank(b);

/**
 * The room a pin needs, in pixels. A building stands up from its place, so it
 * would hide what lies a little to the north of it.
 */
export type Room = { across: number; down: number };

/**
 * Puts places together that would stand on top of each other at this height.
 * The hotel keeps its own spot and takes in what is next to it.
 */
export function gather(places: Pin[], zoom: number, room: Room): Pin[] {
  const world = worldAt(zoom);
  /** Under 1 is too close. */
  const apart = (a: Spot, b: Spot) =>
    Math.hypot(
      ((a.x - b.x) * world) / room.across,
      ((a.y - b.y) * world) / room.down,
    );
  const groups: Pin[][] = [];
  for (const place of [...places].sort(
    (a, b) => Number(b.isBase) - Number(a.isBase),
  )) {
    const [near] = groups
      .map((group) => ({
        group,
        far: apart(group[0].spot, place.spot),
      }))
      .filter(({ far }) => far < 1)
      .sort((a, b) => a.far - b.far);
    if (near) near.group.push(place);
    else groups.push([place]);
  }
  return groups
    .map((group) => ({
      key: group.map(({ key }) => key).join("+"),
      spot: group[0].spot,
      halts: group.flatMap(({ halts }) => halts).sort(inOrder),
      isBase: group[0].isBase,
      isMaybe: group.every(({ isMaybe }) => isMaybe),
    }))
    .sort((a, b) => inOrder(a.halts[0], b.halts[0]));
}

/** Whether a pin comes apart when the map comes closer. */
export function comesApart({ halts }: Pin): boolean {
  const spots = halts.flatMap(({ point }) => (point ? [onWorld(point)] : []));
  return spots.some((spot) => !isSame(spot, spots[0]));
}

/**
 * The numbers of the places in the order of the day, by the halt's key.
 * Checking in and going back to bed have none: that is the hotel.
 */
export function numbersOf(halts: Halt[]): Map<string, number> {
  const counted = halts.filter(
    ({ point, stop }) =>
      point !== null &&
      stop !== null &&
      stop.plan.category !== "lodging" &&
      !isReturn(stop.plan),
  );
  return new Map(counted.map(({ key }, index) => [key, index + 1]));
}

export type Shape = {
  /** How high and how wide the picture is, above its foot. */
  tall: number;
  wide: number;
  /** How wide the plate under it is with its words, and without them. */
  plate: number;
  small: number;
  /** How high the plate is with its words. */
  low: number;
};

const GAP = 3;

type Rect = { left: number; right: number; top: number; bottom: number };

const meets = (a: Rect, b: Rect) =>
  a.left < b.right + GAP &&
  b.left < a.right + GAP &&
  a.top < b.bottom + GAP &&
  b.top < a.bottom + GAP;

/** Where a name stands: under its building, or next to it. */
export type Side = "below" | "right" | "left";

/** Between a building and a name next to it. */
const BESIDE = 3;
/** Under its building is the best place, though not for hiding the way. */
const BELOW_COVERS = 2;
/** How wide somebody is, for how tall they are. */
const BODY = 0.32;

/**
 * Which pins have the room to say their name, and on which side of them. The
 * ones that matter most choose first: `first` is the pin they are at.
 */
export function withWords(
  pins: Pin[],
  shapes: Shape[],
  zoom: number,
  first: string | null,
  {
    says = () => true,
    sight,
    stands,
    way = [],
  }: {
    /** Which pins may say it at all. */
    says?: (pin: Pin) => boolean;
    /** What is on the screen from west to east: a name keeps inside it. */
    sight?: { middle: number; wide: number };
    /** How tall they are, and on which side of the first pin they stand. */
    stands?: { tall: number; isLeft: boolean };
    /** Spots along the way, which had better stay in sight. */
    way?: Spot[];
  } = {},
): Map<string, Side> {
  const world = worldAt(zoom);
  const inSight = ({ left, right }: Rect) =>
    !sight ||
    (left > sight.middle * world - sight.wide / 2 + GAP &&
      right < sight.middle * world + sight.wide / 2 - GAP);
  const rects = pins.map((pin, index) => {
    const { tall, wide, plate, small, low } = shapes[index];
    const [x, y] = [pin.spot.x * world, pin.spot.y * world];
    const across = (width: number) => ({
      left: x - width / 2,
      right: x + width / 2,
    });
    const next = { top: y - (tall + low) / 2, bottom: y - (tall - low) / 2 };
    const edge = wide / 2 + BESIDE;
    const plates: Record<Side, Rect> = {
      below: { ...across(plate), top: y, bottom: y + low },
      right: { left: x + edge, right: x + edge + plate, ...next },
      left: { left: x - edge - plate, right: x - edge, ...next },
    };
    return {
      key: pin.key,
      isBase: pin.isBase,
      mayName: says(pin),
      picture: { ...across(wide), top: y - tall, bottom: y },
      small: { ...across(small), top: y, bottom: y + 20 },
      plates,
    };
  });
  const here = rects.find(({ key }) => key === first)?.picture;
  const body = here &&
    stands && {
      left: stands.isLeft ? here.left - stands.tall * BODY : here.right,
      right: stands.isLeft ? here.left : here.right + stands.tall * BODY,
      top: here.bottom - stands.tall,
      bottom: here.bottom,
    };
  const covers = ({ left, right, top, bottom }: Rect) =>
    way.filter(
      ({ x, y }) =>
        x * world > left &&
        x * world < right &&
        y * world > top &&
        y * world < bottom,
    ).length;
  const weight = ({ key, isBase }: (typeof rects)[number]) =>
    key === first ? 0 : isBase ? 1 : 2;
  const shown = new Map<string, Side>();
  for (const rect of [...rects].sort((a, b) => weight(a) - weight(b))) {
    if (!rect.mayName) continue;
    const isFree = (side: Side) =>
      (side === "below" || inSight(rect.plates[side])) &&
      !(body && meets(rect.plates[side], body)) &&
      rects.every((other) => {
        if (other === rect) return true;
        const named = shown.get(other.key);
        const plate = named ? other.plates[named] : other.small;
        return (
          !meets(rect.plates[side], other.picture) &&
          !meets(rect.plates[side], plate)
        );
      });
    // Where they are it is always below: they stand beside it themselves.
    if (rect.key === first) {
      shown.set(rect.key, "below");
      continue;
    }
    const [best] = (["below", "right", "left"] as const)
      .filter(isFree)
      .map((side) => ({
        side,
        cost: covers(rect.plates[side]) - (side === "below" ? BELOW_COVERS : 0),
      }))
      .sort((a, b) => a.cost - b.cost);
    if (best) shown.set(rect.key, best.side);
  }
  return shown;
}

/**
 * The pins that they stand to the left of. It is the right, unless they would
 * stand in front of another building there.
 */
export function standLeft(
  pins: Pin[],
  shapes: Pick<Shape, "tall" | "wide">[],
  zoom: number,
  man: number,
): Set<string> {
  const world = worldAt(zoom);
  const rects = pins.map(({ spot }, index) => {
    const { tall, wide } = shapes[index];
    const [x, y] = [spot.x * world, spot.y * world];
    return {
      left: x - wide / 2,
      right: x + wide / 2,
      top: y - tall,
      bottom: y,
    };
  });
  const isFree = (body: Rect, own: Rect) =>
    rects.every((other) => other === own || !meets(body, other));
  return new Set(
    pins.flatMap(({ key }, index) => {
      const own = rects[index];
      const upright = { top: own.bottom - man, bottom: own.bottom };
      const right = { left: own.right, right: own.right + man * BODY };
      const left = { left: own.left - man * BODY, right: own.left };
      return !isFree({ ...right, ...upright }, own) &&
        isFree({ ...left, ...upright }, own)
        ? [key]
        : [];
    }),
  );
}
