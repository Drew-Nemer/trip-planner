import type { ActivityCategory } from "@/lib/database.types";
import type { Around } from "./dates";
import { OUTING, TICKET } from "./outing";
import { isTable, NO_NAME, type ReadPlan, readConfirmation } from "./read";

/** More pieces than this are read as fewer, longer ones. */
const MOST_PIECES = 60;

/** What a hotel's letter says as well, which is no table that was booked. */
const HOUSE =
  /\b(?:party of \d+ or|nights?|rooms?|suites?|check-?(?:in|out))\b/i;
const SELLS_TABLES = /\b(?:opentable|resy|your table)\b/i;

/** How a letter begins, which is where the next one starts. */
const OPENING =
  /^(?:.{0,60}\n)?.{0,60}\b(?:subject:|from:|thank you|thanks|welcome|your|confirm(?:ed|ation)|reservation|booking|itinerary|receipt|e-?ticket|opentable|resy)(?![a-z])/i;

/**
 * Whether a piece of a paste is surely a booking by itself. The small print of
 * a flight speaks of check-in, and that of a hotel of tables and lift tickets,
 * so a piece has to say what a real one says.
 */
const SURELY: Partial<
  Record<ActivityCategory, (plan: ReadPlan, text: string) => boolean>
> = {
  travel: ({ title, start_time }) =>
    /^(?:Flight|Train) to /.test(title) || start_time !== null,
  lodging: ({ end_day }) => end_day !== null,
  food: ({ start_time }, text) =>
    start_time !== null &&
    (SELLS_TABLES.test(text) || (isTable(text) && !HOUSE.test(text))),
  activity: ({ confirmation, entry, start_time }, text) =>
    confirmation !== null &&
    ((entry !== null && entry !== TICKET) ||
      (start_time !== null && OUTING.test(text))),
};

const isSure = (plan: ReadPlan, text: string) =>
  plan.day !== null &&
  // "Free of charge until Dec 29" names a day, but nothing happens on it.
  plan.day !== plan.cancel_day &&
  (SURELY[plan.category]?.(plan, text) ?? false);

/** What would be missing if a piece were cut too short, a stay's name most. */
const detailsIn = (plans: ReadPlan[]) =>
  plans.reduce(
    (total, plan) =>
      total +
      [plan.confirmation, plan.start_time, plan.end_time].filter(Boolean)
        .length +
      (plan.category === "lodging" && plan.title !== NO_NAME ? 2 : 0),
    0,
  );

/** One seller's letter can say things twice, and that is still one booking. */
function areTwo(one: ReadPlan, other: ReadPlan): boolean {
  if (one.category !== other.category) {
    return one.category !== "activity" && other.category !== "activity"
      ? true
      : one.confirmation !== other.confirmation;
  }
  // The way there and the way back are read together, with their one number.
  if (one.category === "travel") return false;
  return (
    one.day !== other.day &&
    one.title !== other.title &&
    (one.confirmation === null || one.confirmation !== other.confirmation)
  );
}

function readPieces(pieces: string[], gap: string, around: Around): ReadPlan[] {
  const read = (from: number, to: number) => {
    const text = pieces.slice(from, to).join(gap);
    const plans = readConfirmation(text, around)?.plans ?? [];
    return plans.some((plan) => isSure(plan, text)) ? plans : [];
  };
  let best: { at: number; score: number; opens: boolean } | null = null;
  // From the end, so what stands between two bookings goes with the first,
  // unless the second would miss its number, its hours or its opening. An
  // opening can be two pieces: the seller's name, and then the thanks.
  for (let at = pieces.length - 1; at > 0; at--) {
    const second = read(at, pieces.length);
    if (second.length === 0) continue;
    const first = read(0, at);
    if (!first.some((one) => second.every((two) => areTwo(one, two)))) continue;
    const opens = OPENING.test(pieces[at].trim());
    const score = detailsIn(first) + detailsIn(second) + (opens ? 1.5 : 0);
    const isSameOpening: boolean =
      opens && best?.opens === true && best.at === at + 1;
    if (
      !best ||
      score > best.score ||
      (isSameOpening && score === best.score)
    ) {
      best = { at, score, opens };
    }
  }
  if (!best) {
    return readConfirmation(pieces.join(gap), around)?.plans ?? [];
  }
  return [
    ...readPieces(pieces.slice(0, best.at), gap, around),
    ...readPieces(pieces.slice(best.at), gap, around),
  ];
}

/** Joins neighbors until there are few enough to try every place to cut. */
function fewer(pieces: string[], gap: string): string[] {
  const size = Math.ceil(pieces.length / MOST_PIECES);
  if (size === 1) return pieces;
  return Array.from({ length: Math.ceil(pieces.length / size) }, (_, at) =>
    pieces.slice(at * size, (at + 1) * size).join(gap),
  );
}

/**
 * The plans in a paste that may hold the confirmations of several sellers,
 * such as a flight and a hotel: `readConfirmation` reads one letter, and takes
 * everything in it for the first kind it knows.
 */
export function readBookings(raw: string, around: Around): ReadPlan[] {
  for (const [parts, gap] of [
    [/\n\s*\n/, "\n\n"],
    [/\n/, "\n"],
  ] as const) {
    const pieces = raw.split(parts).filter((piece) => piece.trim());
    // A long letter without a second one in it is not tried line by line.
    if (gap === "\n" && pieces.length > MOST_PIECES) break;
    const plans = readPieces(fewer(pieces, gap), gap, around);
    if (new Set(plans.map(({ category }) => category)).size > 1) return plans;
    if (gap === "\n\n" && plans.length > 1) return plans;
  }
  return readConfirmation(raw, around)?.plans ?? [];
}
