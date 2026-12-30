import type { CalendarPlan } from "./calendar-plan";

const PICTURE = { src: "/building.webp", width: 10, height: 10 };

/** A plan on the calendar that says no more than the test needs. */
export function planOf(
  key: string,
  hours: [start: number, end: number] | null,
  over: Partial<CalendarPlan> = {},
): CalendarPlan {
  const start = hours && hours[0] * 60;
  const time = (hour: number) =>
    `${String(Math.floor(hour)).padStart(2, "0")}:${String((hour % 1) * 60).padStart(2, "0")}:00`;
  return {
    key,
    id: key,
    day: "2027-06-12",
    title: key,
    short: key,
    status: "planned",
    start,
    end: hours && hours[1] * 60,
    hasEnd: hours !== null,
    place: null,
    part: null,
    isMoment: false,
    isStay: false,
    picture: { image: PICTURE, isRide: false },
    goers: null,
    said: null,
    created_at: "2026-12-01T00:00:00Z",
    worn: [],
    changes: [],
    isBare: false,
    moves: true,
    slot: {
      day: "2027-06-12",
      start_time: hours && time(hours[0]),
      end_time: hours && time(hours[1]),
      leave_at: null,
    },
    overAt: null,
    ...over,
  };
}
