import { arrivesAt } from "@/features/travel/arrival";
import { travelModeIn } from "@/features/travel/modes";
import type { Activity, TravelMode } from "@/lib/database.types";
import { daysBetween, formatTime, formatWeekday } from "@/lib/dates";
import type { Leaving } from "./leavings";
import { hourOf } from "./light";

const RIDES: Record<TravelMode, string> = {
  drive: "drive",
  ride: "taxi",
  shuttle: "shuttle",
  bus: "bus",
  train: "train",
  plane: "flight",
  ferry: "ferry",
  walk: "walk",
};

/** "train" for "Train to Vermont". A plan that is no journey keeps its name. */
export function rideWord(
  plan: Pick<Activity, "title" | "travel_mode" | "category">,
): string {
  const mode = travelModeIn(plan.title) ?? plan.travel_mode;
  if (plan.category !== "travel") return plan.title;
  if (mode === "bus" && /\bcoach\b/i.test(plan.title)) return "coach";
  return mode ? RIDES[mode] : plan.title;
}

/** What runs without them. In anything else it is they who arrive. */
const RUNS = new Set(["shuttle", "bus", "coach", "train", "flight", "ferry"]);

/** "coach arrives 2:40 PM", or "arrive 3 PM" for a drive. */
const arrivesWords = (word: string | null, time: string) =>
  `${word && RUNS.has(word) ? `${word} arrives` : "arrive"} ${formatTime(time)}`;

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "train 8:42 AM", as much of it as is known. */
const rideAt = ({ ride }: Leaving, word: string | null) => {
  if (ride?.arrives) return arrivesWords(word, ride.arrives);
  return (
    ride && word && ride.startTime && `${word} ${formatTime(ride.startTime)}`
  );
};

/** When to be out, in the words for which of the times it is. */
export function outBy({
  by,
  checkOut,
  ride,
}: Pick<Leaving, "by" | "checkOut" | "ride">): string | null {
  if (!by) return null;
  if (by === ride?.leaveBy) return `leave by ${formatTime(by)}`;
  return by === checkOut ? `check out by ${formatTime(by)}` : null;
}

/** A line that is never cut or broken between a word and its time. */
const unbroken = (text: string) => text.replaceAll(" ", "\u00a0");

/** The same in as few words as fit beside the train: "Out by 11 AM". */
export function bareOutBy(leaving: Parameters<typeof outBy>[0]): string | null {
  const text = outBy(leaving)?.replace("check out", "out");
  return text ? unbroken(capital(text)) : null;
}

/** "train 8:42 AM" beside the bags. Only a plan's own name may take two lines. */
export function rideAndTime(
  plan: Pick<Activity, "title" | "start_time" | "end_time" | "category">,
  word: string | null,
): string {
  const arrives = arrivesAt(plan);
  if (arrives) return unbroken(arrivesWords(word, arrives));
  const time = plan.start_time && unbroken(formatTime(plan.start_time));
  const both = [word, time].filter(Boolean).join(" ");
  return plan.category === "travel" ? unbroken(both) : both;
}

export type StripWords = { title: string; line: string };

/**
 * What the strip says on the day: where from, and until when. Once the time to
 * be out has passed, only the departure is worth the room.
 */
export function onTheDay(
  leaving: Leaving,
  word: string | null,
  minutes = 0,
): StripWords {
  const { by, from, to, kind, day } = leaving;
  const ride = rideAt(leaving, word);
  const isPast = by !== null && minutes >= hourOf(by);
  const line = [isPast && ride ? null : outBy(leaving), ride]
    .filter(Boolean)
    .join(", ");
  return {
    title: kind === "start" ? "Leaving home" : capital(from || "Checking out"),
    line: capital(
      line || (to && kind !== "start" ? `next, ${to}` : formatWeekday(day)),
    ),
  };
}

/** What it says before that: which day, and where from, which may be cut. */
export function theDayBefore(
  leaving: Leaving,
  word: string | null,
  today: string,
): StripWords {
  const { day, by, from, kind } = leaving;
  const away = daysBetween(today, day);
  const when = away === 1 ? "Tomorrow" : formatWeekday(day);
  const leave =
    kind === "start" ? "leaving home" : from ? `leaving ${from}` : "leaving";
  return {
    title: by && outBy(leaving) ? `${when}, ${formatTime(by)}` : when,
    line: capital(
      [rideAt(leaving, word), !leaving.ride?.arrives && leave]
        .filter(Boolean)
        .join(", "),
    ),
  };
}

/** "Sat, Pine Lodge": the day first, since a long name is cut at its end. */
export function whereAndWhen({ from, kind, day }: Leaving): string {
  const weekday = formatWeekday(day);
  if (!from || kind === "start") return weekday;
  return `${weekday.slice(0, 3)}, ${from}`;
}

/** How long is left, as one number and its unit: "42 min", "2 h 10". */
export function timeLeft(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const over = minutes % 60;
  return over
    ? `${Math.floor(minutes / 60)} h ${over}`
    : `${Math.floor(minutes / 60)} h`;
}

export type Countdown = { text: string; isLeft: boolean; soon: boolean };

/** From here on the time left stands out. */
const SOON = 10;
/** "Time to go" makes way after this long, and so does counting to a train. */
const AN_HOUR = 60;

/**
 * What the strip counts down to: the time to be out, and once that has passed
 * the departure, from an hour before it. In between it is simply time to go.
 * With nothing known but the departure, it counts to that and then stops.
 */
export function countdown(
  { by, ride }: Pick<Leaving, "by" | "ride">,
  minutes: number,
  isDeparture = false,
): Countdown | null {
  if (!by) return null;
  const out = hourOf(by);
  if (isDeparture) {
    const left = out - minutes;
    return left > 0
      ? { text: timeLeft(left), isLeft: true, soon: left <= AN_HOUR }
      : null;
  }
  const departs = Math.max(out, hourOf(ride?.startTime ?? by));
  const next = minutes < out ? out : departs;
  const left = next - minutes;
  if (left > 0 && (next === out || left <= AN_HOUR)) {
    return {
      text: timeLeft(left),
      isLeft: true,
      soon: next !== out || left < SOON,
    };
  }
  if (left <= -AN_HOUR) return null;
  return { text: "Time to go", isLeft: false, soon: true };
}

/** The seats a booking was saved with, or else its code. */
export function onTheTicket(
  plan: Pick<Activity, "notes" | "confirmation">,
): string | null {
  const seats =
    /\bseats?:?\s+(\d+\s?[A-Z]\b(?:(?:,|\s*&|\s*and)\s*\d+\s?[A-Z]\b)*)/i.exec(
      plan.notes ?? "",
    )?.[1];
  if (seats) return `Seat${/[,&]|and/.test(seats) ? "s" : ""} ${seats}`;
  return plan.confirmation ? `Code ${plan.confirmation}` : null;
}

/** "for Mom", "for us": how it is said under a gift. */
export const forName = (name: string) =>
  `for ${/^(us$|me$|an? )/i.test(name) ? name[0].toLowerCase() + name.slice(1) : name}`;
