import type { Place } from "./places";

/*
 * Where things lie in a room. The rooms are drawn 184 units wide and 168
 * high, and everything here is in those units, so a room can be any size on
 * the screen.
 */
export const ROOM = { w: 184, h: 168 };

/** At most this many things are drawn in a room; its number has the rest. */
export const MOST = 5;

/** A place for one thing: the middle of its foot, and the room it has. */
type Slot = {
  x: number;
  foot: number;
  w: number;
  h: number;
  /** The things that belong right here, by name. */
  fits?: RegExp;
};

const SLOTS: Record<Exclude<Place, "closet">, Slot[]> = {
  plug: [
    { x: 95, foot: 119, w: 38, h: 30, fits: /charg|cable|cord|adapter/ },
    { x: 125, foot: 124, w: 34, h: 26, fits: /laptop|tablet|ipad|camera/ },
    { x: 79, foot: 160, w: 34, h: 26 },
    { x: 26, foot: 158, w: 28, h: 24 },
    { x: 118, foot: 162, w: 30, h: 22 },
  ],
  bathroom: [
    { x: 58, foot: 109, w: 40, h: 36, fits: /tooth ?brush/ },
    { x: 131, foot: 110, w: 32, h: 32, fits: /hair ?-?brush|dryer|\bcomb/ },
    { x: 76, foot: 104, w: 24, h: 25, fits: /lotion|shampoo|wash|soap|cream/ },
    { x: 113, foot: 108, w: 24, h: 20, fits: /paste|lipstick|razor|deodorant/ },
    { x: 28, foot: 158, w: 30, h: 26, fits: /towel/ },
  ],
  bed: [
    { x: 45, foot: 117, w: 24, h: 13, fits: /glasses|contacts|watch|\bring/ },
    { x: 95, foot: 142, w: 34, h: 38, fits: /pajama|nightgown|robe|shirt/ },
    { x: 126, foot: 130, w: 26, h: 24, fits: /book|journal|kindle/ },
    { x: 150, foot: 146, w: 28, h: 24 },
    { x: 40, foot: 160, w: 30, h: 24 },
  ],
  safe: [
    { x: 122, foot: 94, w: 24, h: 22, fits: /passport|\bid\b|license|ticket/ },
    {
      x: 142,
      foot: 94,
      w: 15,
      h: 14,
      fits: /\brings?\b|earring|necklace|stud/,
    },
    { x: 78, foot: 107, w: 23, h: 26, fits: /watch|bracelet/ },
    { x: 98, foot: 103, w: 24, h: 18, fits: /wallet|cash|money|card|keys?/ },
    { x: 78, foot: 160, w: 30, h: 24 },
  ],
  fridge: [
    { x: 48, foot: 100, w: 22, h: 17 },
    { x: 70, foot: 100, w: 22, h: 17 },
    { x: 48, foot: 121, w: 22, h: 17 },
    { x: 70, foot: 121, w: 22, h: 17 },
    { x: 59, foot: 142, w: 26, h: 17 },
  ],
};

/** Where a drawing goes: its left, its top and its size. */
export type Laid = { id: string; x: number; y: number; w: number; h: number };

export type Thing = {
  id: string;
  name: string;
  /** How big it lies in a bag, for its shape and to compare it with others. */
  w: number;
  h: number;
  /** Clothes that go on a hanger. */
  hangs: boolean;
};

/** Things standing in their slots, each where it belongs if that is free. */
function inSlots(things: Thing[], slots: Slot[]): Laid[] {
  const free = [...slots];
  const take = (find: (slot: Slot) => boolean) => {
    const at = free.findIndex(find);
    return at === -1 ? undefined : free.splice(at, 1)[0];
  };
  const put = new Map<string, Slot>();
  for (const { id, name } of things) {
    const slot = take(({ fits }) => fits?.test(name.toLowerCase()) ?? false);
    if (slot) put.set(id, slot);
  }
  for (const { id } of things) {
    if (put.has(id)) continue;
    const slot = take(() => true);
    if (slot) put.set(id, slot);
  }
  return things.flatMap(({ id, w, h }) => {
    const slot = put.get(id);
    if (!slot) return [];
    const by = Math.min(slot.w / w, slot.h / h);
    return {
      id,
      x: slot.x - (w * by) / 2,
      y: slot.foot - h * by,
      w: w * by,
      h: h * by,
    };
  });
}

/** The rail in the closet, and how large clothes are on it. */
const RAIL = { from: 50, to: 141, y: 43, most: 80 };
const CLOTHES = 0.6;
const CLOSET_FLOOR: Slot[] = [
  { x: 72, foot: 153, w: 30, h: 30 },
  { x: 106, foot: 154, w: 30, h: 28 },
  { x: 134, foot: 153, w: 26, h: 28 },
  { x: 45, foot: 160, w: 22, h: 26 },
  { x: 160, foot: 160, w: 26, h: 26 },
];

/** Clothes on the rail, side by side as far as it is long. */
function onRail(things: Thing[]): Laid[] {
  const length = RAIL.to - RAIL.from;
  const sized = things.map(({ id, w, h }) => {
    const by = Math.min(CLOTHES, RAIL.most / h, 34 / w);
    return { id, w: w * by, h: h * by };
  });
  const total = sized.reduce((sum, { w }) => sum + w, 0);
  // With little on it the clothes hang apart; with much they overlap.
  const gap = Math.min(8, (length - total) / Math.max(1, sized.length - 1));
  let x =
    RAIL.from + Math.max(0, (length - total - gap * (sized.length - 1)) / 2);
  return sized.map(({ id, w, h }) => {
    const laid = { id, x, y: RAIL.y, w, h };
    x += w + gap;
    return laid;
  });
}

/** Where the things of a room are drawn: the first few, never more. */
export function layRoom(place: Place, things: Thing[]): Laid[] {
  if (place !== "closet") {
    return inSlots(things.slice(0, MOST), SLOTS[place]);
  }
  const hung = things.filter(({ hangs }) => hangs);
  const stood = things.filter(({ hangs }) => !hangs);
  const below = stood.slice(0, Math.max(1, MOST - Math.min(hung.length, 3)));
  const above = hung.slice(0, MOST - Math.min(below.length, 2));
  return [
    ...onRail(above),
    ...inSlots(below.slice(0, MOST - above.length), CLOSET_FLOOR),
  ];
}
