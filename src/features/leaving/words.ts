import { travelModeIn } from "@/features/travel/modes";
import type { Activity, TravelMode } from "@/lib/database.types";
import { daysBetween, formatWeekday } from "@/lib/dates";
import type { Leaving } from "./leavings";

/** "8:05". On the day itself nobody needs to be told morning from evening. */
export function clock(time: string): string {
  const hour = Number(time.slice(0, 2)) % 12 || 12;
  return `${hour}:${time.slice(3, 5)}`;
}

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
  return mode ? RIDES[mode] : plan.title;
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "train 8:42", as much of it as is known. */
const rideAt = ({ ride }: Leaving, word: string | null) =>
  ride && word && ride.startTime && `${word} ${clock(ride.startTime)}`;

/** When to be out, in the words for which of the times it is. */
export function outBy({
  by,
  checkOut,
  ride,
}: Pick<Leaving, "by" | "checkOut" | "ride">): string | null {
  if (!by) return null;
  if (by === ride?.leaveBy) return `leave by ${clock(by)}`;
  return by === checkOut ? `check out by ${clock(by)}` : null;
}

export type StripWords = { title: string; line: string };

/** What the strip says on the day: where from, and until when. */
export function onTheDay(leaving: Leaving, word: string | null): StripWords {
  const { from, to, kind, day } = leaving;
  const line = [outBy(leaving), rideAt(leaving, word)]
    .filter(Boolean)
    .join(", ");
  return {
    title: kind === "start" ? "Leaving home" : capital(from || "Checking out"),
    line: capital(
      line || (to && kind !== "start" ? `next, ${to}` : formatWeekday(day)),
    ),
  };
}

/** What it says before that: which day, and where from. */
export function theDayBefore(
  leaving: Leaving,
  word: string | null,
  today: string,
): StripWords {
  const { day, by, from, kind } = leaving;
  const away = daysBetween(today, day);
  const when = away === 1 ? "Tomorrow" : formatWeekday(day);
  return {
    title: by ? `${when}, ${clock(by)}` : when,
    line: [
      kind === "start" ? "Leaving home" : from ? `Leaving ${from}` : "Leaving",
      rideAt(leaving, word),
    ]
      .filter(Boolean)
      .join(", "),
  };
}

/** "Pine Lodge, Saturday", with the day cut short after a long name. */
export function whereAndWhen({ from, kind, day }: Leaving): string {
  const weekday = formatWeekday(day);
  if (!from || kind === "start") return weekday;
  return `${from}, ${from.length > 14 ? weekday.slice(0, 3) : weekday}`;
}

/** How long is left, as one number and its unit: "42 min", "2 h 10". */
export function timeLeft(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const over = minutes % 60;
  return over
    ? `${Math.floor(minutes / 60)} h ${over}`
    : `${Math.floor(minutes / 60)} h`;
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
