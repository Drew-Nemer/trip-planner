import type { Forecast } from "@/features/weather/forecast";
import { formatShortDay } from "@/lib/dates";

/** The ready-made list that is offered for a cold trip; its key in `KITS`. */
export const COLD_LIST = "cold";

/** This many of the list's things already packed means it was thought of. */
const THOUGHT_OF = 3;

/** A chance of snow worth naming, in percent. */
const LIKELY = 50;

/** Weather codes for snow and snow showers. */
const isSnow = (code: number) =>
  (code >= 71 && code <= 77) || code === 85 || code === 86;

/**
 * Why a trip wants warm things, in a few words such as "Snow on Sat, Jan 2,
 * down to 12°", or null when it neither snows nor freezes.
 */
export function coldReason(
  forecast: Pick<Forecast, "days" | "fahrenheit">,
): string | null {
  const days = Object.entries(forecast.days).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  const snow = days.find(
    ([, day]) => isSnow(day.code) && (day.wet ?? 100) >= LIKELY,
  );
  // Without the unit a number could mean anything, so only snow counts then.
  const freezing =
    forecast.fahrenheit === undefined
      ? []
      : days.filter(([, day]) => day.low <= (forecast.fahrenheit ? 32 : 0));
  const coldest = freezing.reduce<(typeof days)[number] | null>(
    (a, b) => (a && a[1].low <= b[1].low ? a : b),
    null,
  );
  const down = coldest && `down to ${coldest[1].low}°`;
  if (snow) {
    return [`Snow on ${formatShortDay(snow[0])}`, down]
      .filter(Boolean)
      .join(", ");
  }
  return (
    coldest && `Down to ${coldest[1].low}° on ${formatShortDay(coldest[0])}`
  );
}

/** Whether enough of a ready-made list is there that offering it is noise. */
export function alreadyThoughtOf(
  offered: { name: string }[],
  listed: { name: string }[],
): boolean {
  const names = new Set(listed.map((item) => item.name.toLowerCase()));
  const there = offered.filter(({ name }) => names.has(name.toLowerCase()));
  return there.length >= THOUGHT_OF;
}
