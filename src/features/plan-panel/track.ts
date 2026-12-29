import type { StaticImageData } from "next/image";
import { isMoment, planKind } from "@/features/itinerary/kinds";
import { OBJECTS } from "@/features/pictures/set";
import { pickPicture, planPictures } from "@/features/pictures/subjects";
import { formatDrive, type PlanTiming } from "@/features/travel/timing";
import type { Activity, TravelMode } from "@/lib/database.types";
import { formatWeekday } from "@/lib/dates";

export type TrackStop = {
  /** "HH:MM". */
  at: string;
  /** "Get ready", "Leave, 12 min", "Dinner". */
  label: string;
  picture: StaticImageData;
};

/** The object that stands for a plan. */
export function planObject(
  plan: Parameters<typeof planPictures>[0],
): StaticImageData {
  return pickPicture(planPictures(plan), OBJECTS) ?? OBJECTS.place;
}

/** What someone sets off in: a car, a train, their own two feet. */
function vehicle(mode: TravelMode): StaticImageData {
  return planObject({ title: "", category: "travel", travel_mode: mode });
}

/**
 * What happens at the plan's time, in a word: "Dinner" for a restaurant at
 * 8, not "Food", and "Arrive" where the kind says no more than its name does.
 */
function startWord(plan: Activity): string {
  const [subject] = planPictures(plan);
  if (plan.category !== "food") return "Arrive";
  return /^(breakfast|lunch|dinner)$/.test(subject)
    ? subject[0].toUpperCase() + subject.slice(1)
    : planKind(plan).label;
}

/** "Sat", for a time that falls on another day than the plan starts. */
const shortDay = (day: string) => formatWeekday(day).slice(0, 3);

/**
 * The times worth knowing about a plan, in order: when to get ready, when to
 * leave, and when it starts. A journey ends with when it arrives, and a stay
 * runs from check-in to check-out. With fewer than two times there is no
 * path to draw between them, so nothing is returned.
 */
export function trackFor(
  plan: Activity,
  timing: PlanTiming | undefined,
  /** The start of their own "Get ready" before it, which wins. */
  readyAt: string | null = null,
): TrackStop[] {
  if (!plan.start_time) return [];
  if (plan.category === "lodging" && plan.end_day) {
    return plan.end_time
      ? [
          { at: plan.start_time, label: "Check in", picture: OBJECTS.stay },
          {
            at: plan.end_time,
            label: `Check out ${shortDay(plan.end_day)}`,
            picture: OBJECTS.suitcase,
          },
        ]
      : [];
  }
  const stops: TrackStop[] = [];
  const ready = readyAt ?? timing?.getReadyBy;
  if (ready) {
    stops.push({
      at: ready,
      label: !readyAt && timing?.changing ? "Get changed" : "Get ready",
      picture: OBJECTS.wake,
    });
  }
  if (timing?.leaveBy) {
    stops.push({
      at: timing.leaveBy,
      label: `Leave, ${formatDrive(timing.travelMinutes)}`,
      picture: vehicle(timing.mode),
    });
  }
  const journey = plan.category === "travel" && plan.end_time !== null;
  stops.push({
    at: plan.start_time,
    label: plan.category === "travel" ? "Departs" : startWord(plan),
    picture: planObject(plan),
  });
  if (journey && plan.end_time) {
    stops.push({
      at: plan.end_time,
      label: "Arrives",
      picture: OBJECTS.place,
    });
  }
  if (stops.length < 2 || isMoment(plan)) return [];
  return stops;
}
