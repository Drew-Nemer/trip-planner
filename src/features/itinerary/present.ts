/** One row of a day, as far as the clock is concerned. */
export type DayMark = {
  /** When it happens, "HH:MM", or null when it has no time. */
  at: string | null;
  /** When it is over the same day, if that is known. */
  until?: string | null;
  /** True for a plan; false for a line between plans, such as a wait. */
  plan: boolean;
  /** How "Next" puts it: "leave for dinner". A row without it is never next. */
  say?: string;
};

export type Present = {
  /** How many rows sit above the line that marks now. */
  nowAt: number;
  /** How many rows are over and can be folded away. */
  earlier: number;
  /** Minutes left in the plan under way, when its end is known. */
  leftHere: number | null;
  /** The next thing to do, and how many minutes away it is. */
  next: { index: number; minutes: number } | null;
};

function toMinutes(clock: string): number {
  return Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
}

/**
 * Where the present falls in a day's rows. The rows come in the order they
 * are shown: timed ones first, then the ones with no time. A "leave by" can
 * be earlier than the plan above it still ends, so the clock only ever moves
 * forward down the list and there is always exactly one now.
 */
export function readPresent(rows: DayMark[], now: number): Present {
  let latest = Number.NEGATIVE_INFINITY;
  let nowAt = 0;
  for (const [index, row] of rows.entries()) {
    if (!row.at) continue;
    latest = Math.max(latest, toMinutes(row.at));
    if (latest > now) {
      nowAt = index;
      break;
    }
    nowAt = index + 1;
  }

  // The plan under way, or the last one that was: it stays in sight.
  const current = rows
    .slice(0, nowAt)
    .findLastIndex((row) => row.plan && row.at !== null);
  const past = rows.slice(0, Math.max(current, 0));
  const until = rows[current]?.until;
  const start = rows[current]?.at;
  const ends =
    until && start && toMinutes(until) > toMinutes(start)
      ? toMinutes(until) - now
      : null;

  const next = rows.findIndex(
    (row, index) =>
      index >= nowAt && row.say && row.at && toMinutes(row.at) > now,
  );
  return {
    nowAt,
    // One earlier plan takes no more room than the line that would hide it.
    earlier: past.filter((row) => row.plan).length > 1 ? past.length : 0,
    leftHere: ends !== null && ends > 0 ? ends : null,
    next:
      next === -1
        ? null
        : { index: next, minutes: toMinutes(rows[next].at as string) - now },
  };
}
