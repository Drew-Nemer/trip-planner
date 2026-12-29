import type { SunTimes } from "@/features/sky/sun";

/** "08:05" as minutes since midnight. */
export const hourOf = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** How long after sunset it is dark, and before sunrise it no longer is. */
const TWILIGHT = 50;

/** What it is like outside, which the picture behind the house shows. */
export function lightOutside(
  { rise, set }: SunTimes,
  minutes: number,
): "night" | "twilight" | "day" {
  if (minutes < rise - TWILIGHT || minutes > set + TWILIGHT) return "night";
  return minutes < rise + 30 || minutes > set - 40 ? "twilight" : "day";
}
