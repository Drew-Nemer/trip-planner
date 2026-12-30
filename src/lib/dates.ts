// Trip dates are calendar days ("2027-01-02") and wall-clock times ("14:30")
// at the destination. They are handled as UTC throughout so that neither the
// server's nor the phone's time zone can shift a day.

const DAY_MS = 86_400_000;

function toUtc(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}

function fromUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Whether a text is a day on the calendar: "2027-02-30" is not. */
export function isDay(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = toUtc(text);
  return !Number.isNaN(date.getTime()) && fromUtc(date) === text;
}

export function addDays(day: string, count: number): string {
  return fromUtc(new Date(toUtc(day).getTime() + count * DAY_MS));
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / DAY_MS);
}

/** Every day from `start` to `end`, inclusive. */
export function eachDay(start: string, end: string): string[] {
  const count = daysBetween(start, end);
  return Array.from({ length: Math.max(count, 0) + 1 }, (_, i) =>
    addDays(start, i),
  );
}

const weekday = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  timeZone: "UTC",
});
const monthDay = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const shortDay = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

export function formatWeekday(day: string): string {
  return weekday.format(toUtc(day));
}

export function formatMonthDay(day: string): string {
  return monthDay.format(toUtc(day));
}

export function formatShortDay(day: string): string {
  return shortDay.format(toUtc(day));
}

/** "Jan 1 – 3", "Dec 30 – Jan 2" or "Jan 1". */
export function formatDays(start: string, end: string): string {
  if (start === end) return formatMonthDay(start);
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  const last = sameMonth ? String(Number(end.slice(8))) : formatMonthDay(end);
  return `${formatMonthDay(start)} – ${last}`;
}

/** "Jan 1 – 3, 2027", "Dec 30 – Jan 2, 2027" or "Jan 1, 2027". */
export function formatDateRange(start: string, end: string): string {
  return `${formatDays(start, end)}, ${end.slice(0, 4)}`;
}

/** "14:30:00" becomes "2:30 PM"; "09:00" becomes "9 AM". */
export function formatTime(time: string): string {
  const [hourText, minute] = time.split(":");
  const hour = Number(hourText);
  const suffix = hour < 12 ? "AM" : "PM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return minute === "00"
    ? `${hour12} ${suffix}`
    : `${hour12}:${minute} ${suffix}`;
}

/** How a trip relates to today: "In 4 days", "Day 2 of 3", "Tomorrow", and so on. */
export function describeTiming(
  start: string,
  end: string,
  today: string,
): string {
  if (today > end) return "Past";
  if (today >= start) {
    const length = daysBetween(start, end) + 1;
    return length === 1
      ? "Today"
      : `Day ${daysBetween(start, today) + 1} of ${length}`;
  }
  const away = daysBetween(today, start);
  return away === 1 ? "Tomorrow" : `In ${away} days`;
}
