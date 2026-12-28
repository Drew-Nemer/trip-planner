import type { Outfit, TimeOfDay } from "@/lib/database.types";
import { formatShortDay } from "@/lib/dates";

/** Times of day an outfit can be for, in the order a day runs. */
export const TIMES_OF_DAY: Record<TimeOfDay, string> = {
  travel: "Travel",
  morning: "Morning",
  daytime: "Daytime",
  afternoon: "Afternoon",
  evening: "Evening",
};

export const TIME_OF_DAY_VALUES = Object.keys(TIMES_OF_DAY) as TimeOfDay[];

/** "Sat, Jan 2 · Evening", or whichever half is known. */
export function whenLabel(
  outfit: Pick<Outfit, "day" | "time_of_day">,
): string | null {
  const parts = [
    outfit.day && formatShortDay(outfit.day),
    outfit.time_of_day && TIMES_OF_DAY[outfit.time_of_day],
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** Outfits in the order they are worn; ones with no day set come last. */
export function inWearingOrder<T extends Pick<Outfit, "day" | "time_of_day">>(
  outfits: T[],
): T[] {
  const rank = (outfit: T) =>
    `${outfit.day ?? "9999"} ${
      outfit.time_of_day ? TIME_OF_DAY_VALUES.indexOf(outfit.time_of_day) : 9
    }`;
  return [...outfits].sort((a, b) => rank(a).localeCompare(rank(b)));
}
