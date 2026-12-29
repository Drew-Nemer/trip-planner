import type { StaticImageData } from "next/image";
import type { Fit } from "@/features/itinerary/fits";
import { toMinutes } from "@/features/itinerary/slots";
import { formatTime, formatWeekday } from "@/lib/dates";
import type { Spot } from "./place";

/** Somewhere an idea would go well, for a button. */
export type Suggestion = {
  /** "Saturday, 1:15 PM". */
  label: string;
  /** "Free 1 PM to 5:30 PM". */
  words: string;
  spot: Spot;
};

export type Idea = {
  id: string;
  title: string;
  picture: StaticImageData;
  suggestions: Suggestion[];
};

/** What the hand carries, and what is shown where it was dropped. */
export type Piece = Pick<Idea, "title" | "picture">;

export function suggestionFrom(fit: Fit): Suggestion {
  const day = formatWeekday(fit.day);
  return fit.start_time
    ? {
        label: `${day}, ${formatTime(fit.start_time)}`,
        words: fit.words,
        spot: { to: "time", day: fit.day, at: toMinutes(fit.start_time) },
      }
    : {
        label: day,
        words: fit.words,
        spot: { to: "day", day: fit.day },
      };
}

/** The kinds of thing that can be in the hand. */
export const IDEA = "idea";
export const PLAN = "plan";
export const SHELF = "shelf";

/** A drop target's id says where it is, so nothing has to be looked up. */
export const dropId = {
  day: (day: string) => `day|${day}`,
  gap: (day: string, from: number, until: number | null) =>
    `gap|${day}|${from}|${until ?? ""}`,
  beside: (plan: string, side: "before" | "after") => `${side}|${plan}`,
};

export function spotOf(target: string): Spot | null {
  const [kind, one, two, three] = target.split("|");
  switch (kind) {
    case SHELF:
      return { to: "shelf" };
    case "day":
      return { to: "day", day: one };
    case "gap":
      return {
        to: "gap",
        day: one,
        from: Number(two),
        until: three ? Number(three) : null,
      };
    case "before":
    case "after":
      return { to: "beside", plan: one, side: kind };
    default:
      return null;
  }
}
