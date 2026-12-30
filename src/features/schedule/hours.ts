import { DAY_MINUTES } from "@/features/itinerary/slots";

/**
 * The hours of the calendar: which of them are drawn, what they are called,
 * and the sky over them, which is the same for every day.
 */

/** Below this the days begin, unless something is on earlier. */
const USUAL_START = 8;

/** The first hour drawn, for everything on the calendar to be on it. */
export function firstHour(starts: number[]): number {
  return Math.floor(Math.min(...starts, USUAL_START * 60) / 60);
}

/** "9 AM", "noon": the label beside an hour, or none for those in between. */
export function hourLabel(hour: number): string | null {
  if (hour % 3 !== 0 || hour === 0 || hour === 24) return null;
  if (hour === 12) return "noon";
  return hour < 12 ? `${hour} AM` : `${hour - 12} PM`;
}

const parts = (minutes: number) => ({
  hour: Math.floor(minutes / 60) % 12 || 12,
  minute: String(minutes % 60).padStart(2, "0"),
  half: Math.floor(minutes / 60) % 24 < 12 ? "AM" : "PM",
});

/** 870 is "2:30", for beside the hours, which say the half of the day. */
export function clock(minutes: number): string {
  const { hour, minute } = parts(minutes);
  return `${hour}:${minute}`;
}

/** 870 is "2:30 PM", and 840 is "2 PM". */
export function clockWithHalf(minutes: number): string {
  const { hour, minute, half } = parts(minutes);
  return `${hour}${minute === "00" ? "" : `:${minute}`} ${half}`;
}

/** The color of the sky at an hour, from the drawing. Before 7 is dawn. */
const SKY: [number, string][] = [
  [4 * 60, "#6b6fb4"],
  [5 * 60, "#b9a3c8"],
  [6 * 60, "#f3d3c6"],
  [7 * 60, "#fbe9d2"],
  [9 * 60, "#dcecf6"],
  [12 * 60, "#bfdff3"],
  [16 * 60, "#cfe0ef"],
  [18 * 60, "#f7d9bd"],
  [19.5 * 60, "#e0a9b0"],
  [21 * 60, "#8f7cc0"],
  [23 * 60, "#3f3d85"],
];

/** Where the sky ends up, for whatever lies below midnight. */
export const NIGHT = "#332f78";

/** One sky from the first hour drawn to midnight, top to bottom. */
export function skyFrom(hour: number): string {
  const from = hour * 60;
  const length = DAY_MINUTES - from;
  const stops = [...SKY, [DAY_MINUTES, NIGHT] as [number, string]].map(
    ([at, color]) => `${color} ${(((at - from) / length) * 100).toFixed(1)}%`,
  );
  return `linear-gradient(180deg, ${stops.join(", ")})`;
}

/**
 * When words straight on the sky are white. At nine it is still too light for
 * that: black reads better there.
 */
export const isDark = (minutes: number) =>
  minutes > 21 * 60 || minutes < 5 * 60;

/** From here until dawn a word needs something light behind it. */
export const isEvening = (minutes: number) =>
  minutes >= 18 * 60 || minutes < 5 * 60;

/** The nearest quarter of an hour that still fits in the day. */
export function snapped(minutes: number, length = 0): number {
  const last = DAY_MINUTES - Math.max(length, 15);
  const near = Math.round(minutes / 15) * 15;
  return Math.min(Math.max(near, 0), Math.floor(last / 15) * 15);
}

/** The half hour under a tap on free time. */
export function halfHourAt(minutes: number): number {
  const near = Math.floor(minutes / 30) * 30;
  return Math.min(Math.max(near, 0), DAY_MINUTES - 30);
}
