import { firstLight, nightfall } from "@/features/sky/colors";
import type { SunTimes } from "@/features/sky/sun";
import type { Stamp } from "@/lib/clock";

/**
 * One day laid out under its own sky, as plain numbers: which rows there are
 * and which stretch of the day each one is. The rows are not to scale. Each
 * paints the sky from its own time to the next row's, so the light always
 * agrees with the times written beside it.
 */

/** Times are minutes after midnight, on the day itself. */
type Base = {
  key: string;
  at: number | null;
  /**
   * Where a row with no time belongs in the day, for a plan that is only for
   * "the morning". It sorts and is never shown.
   */
  stands?: number | null;
};

/** What a bar needs to know of its plan, by itself or beside another. */
export type Bar = {
  key: string;
  /** How many people stand on it in what they wear for it. */
  standing: number;
  /** Whether it can be picked up: not a booking, which is where it is. */
  moves: boolean;
  /** When it is behind her, or null for never. See `overAt`. */
  overAt: Stamp | null;
  done: boolean;
};
/** A plan, drawn as a frosted bar. */
export type BarRow = Base &
  Bar & {
    type: "bar";
    /** When it is over, if that is known. With two in it, when both are. */
    until: number | null;
    maybe: boolean;
    /** "Afternoon", for a plan with no time that has a place in the day. */
    part: string | null;
    /** About when such a plan is over. */
    partUntil: number | null;
    /** Somebody else's plan in the same hour, which shares the row. */
    beside?: Bar;
  };
/** A moment, straight on the sky: get up, leave, check in. */
export type LineRow = Base & {
  type: "line";
  /** True for a plan, such as checking in; false for what belongs to one. */
  isPlan?: boolean;
  /** The stay it is about, when all it needs is the time to be out by. */
  addsTimeTo?: string;
};
/** Time to spare. */
export type OpenRow = {
  key: string;
  type: "open";
  at: number;
  /** When it ends, or null when nothing else is planned that day. */
  until: number | null;
  /** False when the plan before has no end time, so its start is a guess. */
  known: boolean;
  /** Between two legs of a journey, where the time is not really free. */
  waiting: boolean;
  /** Before the day's first plan, or a day with nothing in it. */
  first: boolean;
};
/** A plan being typed, shown where it would go. */
export type DraftRow = Base & { type: "draft"; until: number | null };
/** The present. */
export type NowRow = {
  key: "now";
  type: "now";
  at: number;
  /** Minutes left in the plan under way, when its end is known. */
  left: number | null;
  /** The row she is at, or was last at: she wears what that was for. */
  after: string | null;
  /** She already stands on the bar right above, so she is not drawn twice. */
  close: boolean;
};

export type SceneRow = BarRow | LineRow | OpenRow | DraftRow | NowRow;

/** A row with the stretch of sky it paints. */
export type LaidRow = SceneRow & { from: number; to: number };

/** Less open sky than this between two plans says nothing. */
export const WORTH_SAYING = 60;
/** A morning is only called free when nothing happens until about now. */
const LATE_START = 11 * 60;
/** After this nobody is offered the rest of the evening. */
const LATE = 21 * 60;
/** The first hour offered for a plan. It still leaves room for breakfast. */
const GETTING_GOING = 8 * 60;

/**
 * The hour a new plan in this free time is offered. A free morning is drawn
 * from first light on, and nobody plans to begin then.
 */
export function offeredAt({
  at,
  until,
  first,
}: Pick<OpenRow, "at" | "until" | "first">): number {
  const slow = first && (until === null || until > GETTING_GOING);
  return slow ? Math.max(at, GETTING_GOING) : at;
}

/**
 * About when they are done with the plans that have no hour, only a part of
 * the day, or null when there are none. Time is not free before that.
 */
export function looseUntil(rows: SceneRow[]): number | null {
  const ends = rows.flatMap((row) =>
    row.type === "bar" ? (row.partUntil ?? []) : [],
  );
  return ends.length > 0 ? Math.max(...ends) : null;
}

/**
 * Adds the open sky at the two ends of a day: a free morning before the
 * first plan and what is left after the last. An empty day is free all day.
 */
export function withEnds(
  rows: SceneRow[],
  sun: SunTimes,
  {
    last = null,
    lastKnown = true,
    coming = false,
    leaving = false,
  }: {
    /** When the last plan is over. */
    last?: number | null;
    lastKnown?: boolean;
    /** The day starts with the way there: the trip has not begun before it. */
    coming?: boolean;
    /** The day ends on the way home, so nothing after it is free. */
    leaving?: boolean;
  } = {},
): SceneRow[] {
  const starts = rows.findIndex((row) => row.at !== null);
  const first = rows[starts]?.at ?? null;
  const open = (row: Partial<OpenRow> & Pick<OpenRow, "key" | "at">) => ({
    type: "open" as const,
    until: null,
    known: true,
    waiting: false,
    first: false,
    ...row,
  });
  /** What is left of the evening. */
  const rest = (at: number, known: boolean) =>
    at < LATE && !leaving ? [open({ key: "rest", at, known })] : [];
  if (first === null) {
    const loose = looseUntil(rows);
    return [
      ...rows,
      ...(loose === null
        ? [open({ key: "all-day", at: firstLight(sun), first: true })]
        : rest(loose, false)),
    ];
  }

  // A morning's plan with no hour yet stands above whatever has one.
  const early = looseUntil(rows.slice(0, starts));
  const morning =
    early === null
      ? open({ key: "morning", at: firstLight(sun), until: first, first: true })
      : open({ key: "morning", at: early, until: first, known: false });
  const free = first >= LATE_START && !coming && morning.at < first;
  const at = early === null ? 0 : starts;
  const out = free ? rows.toSpliced(at, 0, morning) : rows;
  if (last === null) return out;
  const late = looseUntil(
    rows.slice(rows.findLastIndex((row) => row.at !== null) + 1),
  );
  return [
    ...out,
    ...(late !== null && late > last
      ? rest(late, false)
      : rest(last, lastKnown)),
  ];
}

/** Cuts a stretch of open sky in two where something begins. */
function split(
  row: OpenRow,
  at: number,
  resumesAt: number,
): [OpenRow | null, OpenRow | null] {
  return [
    at > row.at ? { ...row, key: `${row.key}-before`, until: at } : null,
    row.until === null || row.until > resumesAt
      ? {
          ...row,
          key: `${row.key}-after`,
          at: resumesAt,
          known: true,
          first: false,
        }
      : null,
  ];
}

const standOf = (row: SceneRow): number | null =>
  row.at ?? ("stands" in row ? (row.stands ?? null) : null);

/** Where something at this time goes: before the first later row. */
function placeAt(rows: SceneRow[], at: number): number {
  let latest = Number.NEGATIVE_INFINITY;
  for (const [index, row] of rows.entries()) {
    const stands = standOf(row);
    if (stands === null) continue;
    latest = Math.max(latest, stands);
    if (latest > at) return index;
  }
  // After the last row with a place, but above the plans for any time at all.
  return rows.findLastIndex((row) => standOf(row) !== null) + 1;
}

/** Whether a time comes before something already in the day. */
export function isEarlier(rows: SceneRow[], at: number | null): boolean {
  return at !== null && rows.some((row) => row.at !== null && row.at > at);
}

/**
 * Adds what comes before a plan. It goes last, except when two plans meet:
 * getting ready for the second can come before the first one starts, and
 * then it stands there and ends the free time it falls in.
 */
export function withLine(rows: SceneRow[], line: LineRow): SceneRow[] {
  const { at } = line;
  if (at === null || !isEarlier(rows, at)) return [...rows, line];
  const index = rows.findIndex((row) => row.at !== null && row.at > at);
  const before = rows[index - 1];
  const cut =
    before?.type === "open" && before.until !== null && before.until > at
      ? [{ ...before, until: at }]
      : before
        ? [before]
        : [];
  return [
    ...rows.slice(0, Math.max(0, index - 1)),
    ...cut,
    line,
    ...rows.slice(index),
  ];
}

/** Puts the plan being typed into its day. */
export function withDraft(
  rows: SceneRow[],
  draft: { at: number | null; until: number | null } | null,
): SceneRow[] {
  if (!draft) return rows;
  const row: DraftRow = { key: "draft", type: "draft", ...draft };
  const { at } = draft;
  if (at === null) {
    // No time: at the end of what there is, above the free evening.
    const rest = rows.at(-1);
    const end = rest?.type === "open" ? rows.length - 1 : rows.length;
    return [...rows.slice(0, end), row, ...rows.slice(end)];
  }
  const index = placeAt(rows, at);
  const before = rows[index - 1];
  if (before?.type === "open") {
    const [above, below] = split(before, at, draft.until ?? at);
    return [
      ...rows.slice(0, index - 1),
      ...(above ? [above] : []),
      row,
      ...(below ? [below] : []),
      ...rows.slice(index),
    ];
  }
  return [...rows.slice(0, index), row, ...rows.slice(index)];
}

/**
 * Shows a plan that was just let go where it is going, while that saves.
 * Beside another plan it stands right above or below that plan's row.
 */
export function withPlaced(
  rows: SceneRow[],
  spot:
    | { at: number | null; until: number | null }
    | { beside: string; side: "before" | "after" },
): SceneRow[] {
  if (!("beside" in spot)) return withDraft(rows, spot);
  const index = rows.findIndex(({ key }) => key === `plan-${spot.beside}`);
  if (index < 0) return withDraft(rows, { at: null, until: null });
  const cut = spot.side === "after" ? index + 1 : index;
  const row: DraftRow = { key: "draft", type: "draft", at: null, until: null };
  return [...rows.slice(0, cut), row, ...rows.slice(cut)];
}

/** Draws the line that marks now, and counts free time from it. */
export function withNow(rows: SceneRow[], now: number | null): SceneRow[] {
  if (now === null) return rows;
  const index = placeAt(rows, now);
  const under = rows[index - 1];
  const bars = rows.slice(0, index).filter((row) => row.type === "bar");
  const at = bars.at(-1) ?? null;
  const line: NowRow = {
    key: "now",
    type: "now",
    at: now,
    // Two plans side by side don't end together, so it says nothing there.
    left: at?.until && !at.beside && at.until > now ? at.until - now : null,
    after: at?.key ?? null,
    close: under !== undefined && under === at && at.standing > 0,
  };
  if (under?.type === "open") {
    const [above, below] = split(under, now, now);
    return [
      ...rows.slice(0, index - 1),
      ...(above ? [above] : []),
      line,
      ...(below ? [below] : []),
      ...rows.slice(index),
    ];
  }
  return [...rows.slice(0, index), line, ...rows.slice(index)];
}

/**
 * Gives every row its stretch of sky. Time only moves forward down the list:
 * a "leave" that falls before the plan above it ends stays at that plan's
 * light, and a plan with no time takes the light it stands in. `ends` is
 * when the night picture takes over.
 */
export function laySky(
  rows: SceneRow[],
  sun: SunTimes,
): { rows: LaidRow[]; opens: number; ends: number } {
  const top = rows.find((row) => row.at !== null);
  const first = top?.at ?? firstLight(sun);
  // Before the first plan there is a little of the time before it. Open sky
  // needs none: it is that time.
  const lead = top?.type === "open" ? 0 : 20;
  const opens = Math.max(0, Math.min(first - lead, firstLight(sun)));
  let clock = opens;
  const starts = rows.map((row) => {
    if (row.at !== null) clock = Math.max(clock, row.at);
    return clock;
  });
  const lastRow = rows.at(-1);
  const lastEnd =
    lastRow && "until" in lastRow && lastRow.until ? lastRow.until : clock;
  const ends = Math.max(nightfall(sun), Math.min(lastEnd, 24 * 60), clock);
  return {
    opens,
    ends,
    rows: rows.map((row, index) => {
      const next = starts[index + 1];
      const to =
        next ??
        // Open sky runs on into the night; a plan stops at its own end.
        (row.type === "open"
          ? ends
          : Math.max(clock, Math.min(lastEnd, 24 * 60)));
      return { ...row, from: starts[index], to };
    }),
  };
}

/** How tall open sky is drawn: more of it for more time, up to a point. */
export function openHeight(row: Pick<OpenRow, "at" | "until">): number {
  const minutes = row.until === null ? 240 : row.until - row.at;
  if (minutes < WORTH_SAYING) return Math.round(8 + minutes / 5);
  return Math.round(Math.min(132, 48 + minutes * 0.25));
}

/**
 * The rows the day's sheet reaches behind: from its first plan to its last,
 * with the lines that belong to them and the free time between. Before and
 * after that is only sky, and an empty day has no sheet.
 */
export function sheetRows(
  rows: Pick<SceneRow, "type">[],
): { first: number; last: number } | null {
  const isPlan = ({ type }: Pick<SceneRow, "type">) =>
    type !== "open" && type !== "now";
  const first = rows.findIndex(isPlan);
  return first === -1 ? null : { first, last: rows.findLastIndex(isPlan) };
}

/** Whether open sky says how long it is and offers its plus. */
export function saysFree(row: Pick<OpenRow, "at" | "until">): boolean {
  return row.until === null || row.until - row.at >= WORTH_SAYING;
}
