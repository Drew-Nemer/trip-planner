import { isReturn } from "@/features/itinerary/kinds";
import { modeOf, TRAVEL_MODES } from "@/features/travel/modes";
import type { Activity } from "@/lib/database.types";
import { formatTime } from "@/lib/dates";
import { shortClock } from "./row-style";

/** "85 Pike St", which tells nobody at a glance where that is. */
const STREET =
  /^\d+\S*\s.*\b(st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|ln|lane|way|hwy|highway|rte|route|ct|court|pl|place|pkwy|parkway|sq|square|ter|terrace|cir|circle|pike)\b\.?(\s+([ns][ew]?|[ew]|#.*|\d.*|(apt|suite|ste|unit|floor)\b.*))?$/i;

/**
 * The part of an address worth a glance: "Doc Ponds", not its street. Null
 * for an address that is only a street; the opened plan has the whole of it.
 */
export function placeName(location: string): string | null {
  const name = location.split(",")[0].trim();
  return name && !STREET.test(name) ? name : null;
}

/** True when the name says the place already: "Ski at Stowe", "Back to the lodge". */
function saysWhere(title: string, place: string): boolean {
  const name = title.toLowerCase();
  const heading = /\bto\s+(?:the\s+)?(\S.*)$/.exec(name)?.[1];
  return (
    name.includes(place.toLowerCase()) ||
    (heading !== undefined && place.toLowerCase().includes(heading))
  );
}

/**
 * What a plan says under its name: where it is and until when, or for a
 * journey when it arrives. A train's place is where it leaves from; a drive's
 * is where it ends. The two are apart so a long place is cut, not the time.
 */
export function detailOf(
  plan: Activity,
  /** For a plan whose start is not written beside it. */
  withStart = plan.status === "idea",
): {
  where: string | null;
  when: string | null;
} {
  const place = plan.location && placeName(plan.location);
  const goes = plan.category === "travel";
  const mode = goes ? modeOf(plan) : null;
  const leavesFrom = mode !== null && !TRAVEL_MODES[mode].ownPace;
  const named = place && !saysWhere(plan.title, place);
  const { start_time, end_time } = plan;
  // "Until 5:00" after a start at 1:00 looks right, also when it is 5 AM.
  const isEarlier = start_time && end_time && end_time < start_time;
  const until =
    end_time &&
    `${goes ? "arrives" : "until"} ${isEarlier ? formatTime(end_time) : shortClock(end_time)}`;
  const when =
    withStart && start_time
      ? [shortClock(start_time), until].filter(Boolean).join(" ")
      : until;
  // A way back has its address at the end of it.
  if (named && !isReturn(plan)) {
    return {
      where: `${leavesFrom ? "From " : ""}${place}`,
      when: when || null,
    };
  }
  return { where: null, when: when ? capitalised(when) : null };
}

const capitalised = (text: string) => text[0].toUpperCase() + text.slice(1);
