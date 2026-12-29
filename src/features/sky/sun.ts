import { stampIn } from "@/lib/clock";

/** When the sun comes up and goes down, in minutes after local midnight. */
export type SunTimes = { rise: number; set: number };

/** Where a sky is. The time zone is named, such as "America/New_York". */
export type SkyPlace = {
  latitude: number;
  longitude: number;
  timezone: string;
};

/** For a place nobody has found on the map yet: a day in spring. */
export const USUAL_SUN: SunTimes = { rise: 6 * 60 + 30, set: 18 * 60 + 30 };

const HALF_DAY = 12 * 60;
const radians = (degrees: number) => (degrees * Math.PI) / 180;
const degrees = (value: number) => (value * 180) / Math.PI;

/** How far a clock in this zone is ahead of UTC at noon UTC, in minutes. */
function offsetAt(timezone: string, day: string): number | null {
  const local = stampIn(timezone, new Date(`${day}T12:00:00Z`));
  if (!local) return null;
  const days = Math.round(
    (Date.parse(`${local.slice(0, 10)}T00:00:00Z`) -
      Date.parse(`${day}T00:00:00Z`)) /
      86_400_000,
  );
  const minutes =
    Number(local.slice(11, 13)) * 60 + Number(local.slice(14, 16));
  return days * 24 * 60 + minutes - HALF_DAY;
}

/**
 * Sunrise and sunset at a place on a day, by the usual formula (the one
 * NOAA's solar calculator page gives), good to a minute or two. No service
 * is asked. Where the sun does not rise or set that day, the usual times.
 */
export function sunTimes(place: SkyPlace | null, day: string): SunTimes {
  if (!place) return USUAL_SUN;
  const offset = offsetAt(place.timezone, day);
  if (offset === null) return USUAL_SUN;
  const year = Number(day.slice(0, 4));
  const dayOfYear =
    (Date.parse(`${day}T00:00:00Z`) - Date.UTC(year, 0, 1)) / 86_400_000;
  const angle = ((2 * Math.PI) / 365.25) * dayOfYear;
  // How far a sundial is from the clock, in minutes.
  const equation =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(angle) -
      0.032077 * Math.sin(angle) -
      0.014615 * Math.cos(2 * angle) -
      0.040849 * Math.sin(2 * angle));
  // How far north of the equator the sun stands.
  const tilt =
    0.006918 -
    0.399912 * Math.cos(angle) +
    0.070257 * Math.sin(angle) -
    0.006758 * Math.cos(2 * angle) +
    0.000907 * Math.sin(2 * angle) -
    0.002697 * Math.cos(3 * angle) +
    0.00148 * Math.sin(3 * angle);
  const north = radians(place.latitude);
  // 90.833°: the top edge of the sun on the horizon, seen through air.
  const half =
    Math.cos(radians(90.833)) / (Math.cos(north) * Math.cos(tilt)) -
    Math.tan(north) * Math.tan(tilt);
  if (Math.abs(half) > 1) return USUAL_SUN;
  const noon = HALF_DAY - 4 * place.longitude - equation + offset;
  const halfDay = 4 * degrees(Math.acos(half));
  const rise = Math.round(noon - halfDay);
  const set = Math.round(noon + halfDay);
  // A clock far from its own sun could put sunset on the next day.
  return rise > 0 && set < 24 * 60 && set - rise > 60
    ? { rise, set }
    : USUAL_SUN;
}
