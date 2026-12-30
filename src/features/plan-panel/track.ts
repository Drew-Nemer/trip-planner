import type { StaticImageData } from "next/image";
import { isMoment, planKind } from "@/features/itinerary/kinds";
import { OBJECTS } from "@/features/pictures/set";
import { pickPicture, planPictures } from "@/features/pictures/subjects";
import { isArrival } from "@/features/travel/arrival";
import { modeOf, TRAVEL_MODES } from "@/features/travel/modes";
import { formatDrive, type PlanTiming } from "@/features/travel/timing";
import type { Activity, TravelMode } from "@/lib/database.types";
import { addDays, daysBetween, formatWeekday } from "@/lib/dates";

export type TrackStop = {
  /** "HH:MM". */
  at: string;
  /** "Fri", for a stay's two times, which are days apart. */
  day?: string;
  /** "Get ready", "Leave", "Dinner", "South Station". */
  label: string;
  /** What is said on the line from here to the next one: "3 hr 55 min". */
  gap?: string;
};

/** The object that stands for a plan. */
export function planObject(
  plan: Parameters<typeof planPictures>[0],
): StaticImageData {
  return pickPicture(planPictures(plan), OBJECTS) ?? OBJECTS.place;
}

/**
 * What happens at the plan's time, in a word: "Dinner" for a restaurant at
 * 8, not "Food", and "Starts" where the kind says no more than its name does.
 */
function startWord(plan: Activity): string {
  const [subject] = planPictures(plan);
  if (plan.category !== "food") return "Starts";
  return /^(breakfast|lunch|dinner)$/.test(subject)
    ? subject[0].toUpperCase() + subject.slice(1)
    : planKind(plan).label;
}

/** An end before the start is the morning after: "Sun 12:30". */
export const nextDay = ({
  day,
  start_time: start,
  end_time: end,
}: Pick<Activity, "day" | "start_time" | "end_time">): string | undefined =>
  start && end && end < start ? shortDay(addDays(day, 1)) : undefined;

/** "Flight to Seattle" with only Seattle's airport typed gets in there. */
function endsAtItsPlace({ title, location, arrives_at }: Activity): boolean {
  const [, to] = /\bto\s+(\p{Lu}.*)$/u.exec(title) ?? [];
  return Boolean(
    to &&
      !arrives_at &&
      location?.split(",")[0].toLowerCase().includes(to.toLowerCase()),
  );
}

const shortDay = (day: string) => formatWeekday(day).slice(0, 3);
/** "South Station, 700 Atlantic Ave" is South Station. */
const shortPlace = (place: string | null) => place?.split(",")[0].trim();

function minutesBetween(start: string, end: string): number {
  const at = (clock: string) =>
    Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
  return (at(end) - at(start) + 1440) % 1440;
}

/**
 * A flight's two times are each the clock where it is then, so what lies
 * between them is not how long it flies.
 */
const crossesZones = (mode: TravelMode | null) => mode === "plane";

/**
 * The times worth knowing about a plan, in order. Before it: when to get
 * ready, when to leave, when it starts. A journey runs from where it leaves
 * to where it arrives, and a stay from check-in to check-out. Once it is
 * over, how to get there on time is of no use, so only its own times stay.
 */
export function trackFor(
  plan: Activity,
  timing?: PlanTiming,
  /** The start of their own "Get ready" before it, which wins. */
  readyAt: string | null = null,
  over = false,
): TrackStop[] {
  const { start_time: start, end_time: end } = plan;
  if (!start) {
    // A ticket's other hour may be the one that is still missing.
    return end && plan.category === "travel"
      ? [{ at: end, label: "Arrives" }]
      : [];
  }
  if (plan.category === "lodging") return stayTrack(plan, start);

  const before: TrackStop[] = [];
  const ready = over ? null : (readyAt ?? timing?.getReadyBy);
  if (ready) {
    before.push({
      at: ready,
      label: !readyAt && timing?.changing ? "Get changed" : "Get ready",
    });
  }
  if (timing?.leaveBy && !over) {
    before.push({ at: timing.leaveBy, label: "Leave" });
  }

  if (plan.category === "travel") {
    const mode = modeOf(plan);
    // A train's place is where it leaves from; a drive's is where it ends.
    const ownPace = mode !== null && TRAVEL_MODES[mode].ownPace;
    const intoIt = ownPace || endsAtItsPlace(plan);
    const from = ownPace
      ? "Leave"
      : ((intoIt ? null : shortPlace(plan.location)) ?? "Departs");
    const to = shortPlace(intoIt ? plan.location : plan.arrives_at);
    if (!end) {
      const label = isArrival(plan) ? "Arrives" : from;
      return [...before, { at: start, label }];
    }
    const gap = formatDrive(minutesBetween(start, end));
    return [
      // Getting ready and leaving for the train, and its two ends, are more
      // than a phone's width holds. When to leave is the one to know.
      ...before.slice(-1),
      { at: start, label: from, ...(crossesZones(mode) ? {} : { gap }) },
      { at: end, day: nextDay(plan), label: to ?? "Arrives" },
    ];
  }
  if (isMoment(plan)) return [{ at: start, label: planKind(plan).label }];
  if (before.length > 0)
    return [...before, { at: start, label: startWord(plan) }];
  return [
    { at: start, label: startWord(plan) },
    ...(end ? [{ at: end, day: nextDay(plan), label: "Ends" }] : []),
  ];
}

function stayTrack(plan: Activity, start: string): TrackStop[] {
  const { day, end_day, end_time } = plan;
  const checkIn = { at: start, day: shortDay(day), label: "Check in" };
  if (!end_day) return [checkIn];
  const nights = daysBetween(day, end_day);
  const gap = `${nights} ${nights === 1 ? "night" : "nights"}`;
  return end_time
    ? [
        { ...checkIn, gap },
        { at: end_time, day: shortDay(end_day), label: "Check out" },
      ]
    : [{ ...checkIn, label: `Check in, ${gap}` }];
}

/**
 * How far along its times a plan is, from 0 at the first to 1 at the last,
 * or null when it is not under way.
 */
export function howFar(
  plan: Activity,
  stops: TrackStop[],
  now: { today: string; minutes: number } | null,
): number | null {
  if (!now || stops.length < 2 || plan.category === "lodging") return null;
  const minutes = (clock: string) => minutesBetween("00:00", clock);
  const first = minutes(stops[0].at);
  const last = first + minutesBetween(stops[0].at, stops[stops.length - 1].at);
  const at = now.minutes + (now.today > plan.day ? 1440 : 0);
  if (now.today < plan.day || at < first || at > last || last === first) {
    return null;
  }
  // The stops stand evenly on the line, however far apart their times are.
  let start = first;
  for (let index = 1; index < stops.length; index++) {
    const next = start + minutesBetween(stops[index - 1].at, stops[index].at);
    if (at <= next) {
      const along = next === start ? 1 : (at - start) / (next - start);
      return (index - 1 + along) / (stops.length - 1);
    }
    start = next;
  }
  return 1;
}
