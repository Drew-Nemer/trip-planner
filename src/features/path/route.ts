/**
 * The trip as a road, seen from a hill, and read like a page: from the top
 * down, and each row from left to right. It runs along the front of a row of
 * buildings, out of the picture on the right, and comes in again on the left,
 * a row nearer. `x` goes across and `y` goes ahead, away from her, in pixels
 * as they look right at the front. The first row is at 0, the later ones are
 * nearer, so below it.
 */
export type Point = { x: number; y: number };

export type RouteDay = {
  day: string;
  /** Which of the trip's places this day is spent in. */
  place: number;
  stops: {
    id: string;
    rides: boolean;
    /** The room its name needs, across: on two lines, and on one. */
    wide: number;
    long: number;
    /** How far what stands there reaches up from the road. */
    tall: number;
  }[];
};

export type Cell = {
  /** The least it needs, across. */
  least: number;
} & (
  | { kind: "day"; day: number }
  /** Where a new place begins. */
  | { kind: "place"; place: number }
  | { kind: "stop"; stop: number }
  /** Room for a plan, on a day without any. */
  | { kind: "open"; day: number }
);

type Row = { cells: Cell[]; place: number; leg: boolean };

export type Sizes = {
  /** Half the width that things stand along. */
  reach: number;
  /** How far from the middle the road is out of the picture. */
  edge: number;
  /** From one row to the next, and to a row with nothing but a ride. */
  gap: number;
  legGap: number;
  /** How tall people are, who stand to one side of a plan. */
  man: number;
  /** What the view behind a place takes up, where the next one begins. */
  view: number;
  /**
   * What hangs below the road under a plan: a time and a name on one line,
   * with the air around it, and what a second line adds. A building needs
   * `room` to either side of its middle to be clear of one. None is wider
   * than `most`.
   */
  plate: { tall: number; line: number; room: number; most: number };
  /**
   * What the sign of a day needs, across, that of each place (0 for none),
   * and the room for a plan on an empty day.
   */
  sign: { day: number; places: number[]; open: number };
  /** Whether several days may share a row. */
  shared: boolean;
};

export type Placed = Cell &
  Point & {
    place: number;
    /** The room it has, across. */
    wide: number;
  };

export type Route = {
  cells: Placed[];
  /** For each stop, how far along the road it is. */
  along: number[];
  /** The road along each row, and all of them after each other. */
  roads: Point[][];
  line: Point[];
  /** How far along the road each point of the line is. */
  reached: number[];
  /** The ground of each place, from its near end to its far one. */
  places: { from: number; to: number }[];
  /** How far ahead each row is, the first one the furthest. */
  rows: number[];
};

const widthOf = (cells: Cell[]) =>
  cells.reduce((sum, { least }) => sum + least, 0);

/** Fills rows from the front, each up to a width. */
function fill(cells: Cell[], room: number): Cell[][] {
  const rows: Cell[][] = [];
  for (const cell of cells) {
    const row = rows.at(-1);
    if (row && widthOf(row) + cell.least <= room) row.push(cell);
    else rows.push([cell]);
  }
  return rows;
}

/** A full day takes more than one row, about as much on each. */
function evenly(cells: Cell[], room: number): Cell[][] {
  let rows = fill(cells, room);
  for (let less = room - 8; less > room / 2; less -= 8) {
    const tighter = fill(cells, less);
    if (tighter.length > rows.length) break;
    rows = tighter;
  }
  return rows;
}

/** Which signs and stops stand in which row. */
export function rowsOf(days: RouteDay[], sizes: Sizes): Row[] {
  const rows: Row[] = [];
  const room = sizes.reach * 2;
  let stop = 0;
  const add = (cells: Cell[], place: number) => {
    const last = rows.at(-1);
    if (
      sizes.shared &&
      last?.place === place &&
      !last.leg &&
      widthOf([...last.cells, ...cells]) <= room
    ) {
      last.cells.push(...cells);
      return;
    }
    for (const row of evenly(cells, room)) {
      rows.push({ cells: row, place, leg: false });
    }
  };
  for (const [index, { place, stops }] of days.entries()) {
    const arrives = place !== days[index - 1]?.place;
    const cells = stops.map(
      ({ wide }, i): Cell => ({ kind: "stop", stop: stop + i, least: wide }),
    );
    if (!cells.length) {
      cells.push({ kind: "open", day: index, least: sizes.sign.open });
    }
    const sign: Cell = { kind: "day", day: index, least: sizes.sign.day };
    stop += stops.length;
    if (!arrives) {
      add([sign, ...cells], place);
      continue;
    }
    // The way to a new place is a stretch of road of its own. What comes
    // before it that day, such as checking out, is still at the last one.
    const ride = stops.findIndex(({ rides }) => rides);
    const before = ride > 0 && index > 0 ? ride : 0;
    let after = ride === -1 ? 0 : ride;
    while (stops[after]?.rides) after += 1;
    if (before) add([sign, ...cells.slice(0, before)], days[index - 1].place);
    if (after) {
      const way = cells.slice(before, after);
      rows.push({ cells: before ? way : [sign, ...way], place, leg: true });
    }
    const board = sizes.sign.places[place];
    add(
      [
        ...(board ? [{ kind: "place" as const, place, least: board }] : []),
        ...(after ? [] : [sign]),
        ...cells.slice(after),
      ],
      place,
    );
  }
  return rows;
}

const STEP = 6;

type Across = { cell: Cell; x: number; wide: number };

/** Where in its row everything goes. */
function shareOut({ cells }: Row, reach: number): Across[] {
  // Whatever room is left goes to the plans, not to the signs.
  const grows = ({ kind }: Cell) => kind === "stop" || kind === "open";
  const spare =
    (reach * 2 - widthOf(cells)) / Math.max(1, cells.filter(grows).length);
  let across = -reach;
  return cells.map((cell) => {
    const wide = cell.least + (grows(cell) ? Math.max(0, spare) : 0);
    across += wide;
    return { cell, wide, x: across - wide / 2 };
  });
}

export function layRoute(days: RouteDay[], sizes: Sizes): Route {
  const rows = rowsOf(days, sizes);
  const plans = days.flatMap(({ stops }) => stops);
  const { reach, edge, plate } = sizes;
  const cells: Placed[] = [];
  const roads: Point[][] = [];
  const places: Route["places"] = [];
  const ahead: number[] = [];
  // Each row sags a little in the middle, like a rope.
  const sag = (x: number) => 7 * Math.min(0.6, (x / reach) ** 2 - 1);

  /**
   * How far apart two rows have to be. Names hang down over the row in front
   * of them, but never over a roof, or where someone's head would cover them.
   */
  const apart = (behind: Across[], front: Across[]) =>
    behind.flatMap(({ cell, x, wide }) => {
      if (cell.kind !== "stop") return [];
      const roofs = front.flatMap((other) => {
        if (other.cell.kind !== "stop") return [];
        const off = Math.abs(other.x - x) - cell.least / 2;
        if (off < plate.room) {
          return [Math.max(plans[other.cell.stop].tall, sizes.man)];
        }
        return off < plate.room + sizes.man * 0.6 ? [sizes.man] : [];
      });
      const lines =
        plans[cell.stop].long > Math.min(wide, plate.most) ? plate.line : 0;
      return roofs.length ? [Math.max(...roofs) + plate.tall + lines] : [];
    });

  let y = 0;
  let behind: Across[] = [];
  for (const [index, row] of rows.entries()) {
    const before = rows[index - 1];
    const across = shareOut(row, reach);
    const gap = row.leg ? sizes.legGap : sizes.gap;
    if (!before) places[row.place] = { from: y, to: y + 4000 };
    else if (before.place === row.place) {
      y -= Math.max(gap, ...apart(behind, across));
    } else {
      y -= gap + sizes.view;
      const border = y + sizes.gap * 0.86;
      places[before.place].from = border;
      places[row.place] = { from: border, to: border };
    }

    ahead.push(y);
    const road: Point[] = [];
    for (let x = -edge; x <= edge; x += STEP) road.push({ x, y: y + sag(x) });
    roads.push(road);
    for (const { cell, x, wide } of across) {
      cells.push({ ...cell, x, y: y + sag(x), place: row.place, wide });
    }
    behind = across;
  }
  const final = places.at(-1);
  if (final) final.from = y - 4000;

  // Out of sight, from the end of one row to the next, is no way to go.
  const line = roads.flat();
  const reached: number[] = [];
  for (const [i, { x, y }] of line.entries()) {
    const last = line[i - 1];
    const step = last && last.x < x ? Math.hypot(x - last.x, y - last.y) : 0;
    reached.push((reached[i - 1] ?? 0) + step);
  }
  const along: number[] = [];
  for (const cell of cells) {
    if (cell.kind !== "stop") continue;
    const far = line.map(({ x, y }) => Math.hypot(x - cell.x, y - cell.y));
    along[cell.stop] = reached[far.indexOf(Math.min(...far))];
  }
  return { cells, along, roads, line, reached, places, rows: ahead };
}

/** The place on the road a distance along it. */
export function onRoad({ line, reached }: Route, along: number): Point {
  let [low, high] = [0, reached.length - 1];
  while (low < high - 1) {
    const middle = (low + high) >> 1;
    if (reached[middle] <= along) low = middle;
    else high = middle;
  }
  const length = reached[high] - reached[low] || 1;
  const t = Math.min(1, Math.max(0, (along - reached[low]) / length));
  return {
    x: line[low].x + (line[high].x - line[low].x) * t,
    y: line[low].y + (line[high].y - line[low].y) * t,
  };
}

/** How far along the road a place between two stops is: 1.5 is halfway. */
export function alongAt({ along, line, reached }: Route, at: number): number {
  // Without any plans she waits at the start of the road.
  if (!along.length) return reached[line.findIndex(({ x }) => x >= 0)];
  const place = Math.min(along.length - 1, Math.max(0, at));
  const [before, after] = [along[Math.floor(place)], along[Math.ceil(place)]];
  return before + (after - before) * (place % 1);
}

/** Between which two stops a place on the road is: the other way around. */
export function atAlong({ along }: Route, far: number): number {
  if (!along.length) return 0;
  const after = along.findIndex((stop) => stop >= far);
  if (after === 0) return 0;
  if (after === -1) return along.length - 1;
  const [a, b] = [along[after - 1], along[after]];
  return after - 1 + (far - a) / (b - a);
}

/**
 * How far they get along the road when a hand pulls it on by `by`. What is
 * left of the road is shared out over what is left to pull, so that both end
 * together, however few rows of it there are to scroll.
 */
export function pulledTo(
  /** Where they are along it, and where the road ends. */
  { far, length }: { far: number; length: number },
  /** How far it was pulled before, of all it can be. */
  { from, reach, by }: { from: number; reach: number; by: number },
): number {
  const left = by > 0 ? reach - from : from;
  if (left <= 0) return far;
  const share = Math.min(1, Math.abs(by) / left);
  return far + (by > 0 ? length - far : -far) * share;
}

/** The stretch of the road that lies between so far ahead and so far ahead. */
export function stretchOf(
  { line, reached }: Route,
  nearest: number,
  farthest: number,
): [from: number, to: number] {
  const from = line.findIndex(({ y }) => y <= farthest);
  const to = line.findLastIndex(({ y }) => y >= nearest);
  return [
    reached[from === -1 ? line.length - 1 : from],
    reached[Math.max(0, to)],
  ];
}

/** Between which two stops the road comes closest to a point. */
export function nearestAt(route: Route, to: Point): number {
  const { line, reached } = route;
  let best = { far: Infinity, along: 0 };
  for (const [i, point] of line.entries()) {
    const far = (point.x - to.x) ** 2 + (point.y - to.y) ** 2;
    if (far < best.far) best = { far, along: reached[i] };
  }
  return atAlong(route, best.along);
}
