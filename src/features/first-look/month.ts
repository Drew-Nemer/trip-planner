import { addDays, daysBetween, eachDay, formatDays } from "@/lib/dates";

/** The days of a trip as they are being picked: first the one, then the other. */
export type Span = { from: string | null; to: string | null };

/** The month so many after this one, as "2027-01". */
export function monthAfter(month: string, count: number): string {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + count, 1))
    .toISOString()
    .slice(0, 7);
}

/** A month in rows of seven, Sunday first. Days of other months are null. */
export function monthWeeks(month: string): (string | null)[][] {
  const first = `${month}-01`;
  const days = eachDay(first, addDays(`${monthAfter(month, 1)}-01`, -1));
  const before = new Date(`${first}T00:00:00Z`).getUTCDay();
  const cells = [...Array<null>(before).fill(null), ...days];
  return Array.from({ length: Math.ceil(cells.length / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => cells[week * 7 + day] ?? null),
  );
}

/** A tap on a day: the first day of the trip, or the last one after it. */
export function pickDay({ from, to }: Span, day: string): Span {
  return from && !to && day >= from
    ? { from, to: day }
    : { from: day, to: null };
}

/** "Jan 1 to 3, 3 days". */
export function sayDays(from: string, to: string): string {
  const count = daysBetween(from, to) + 1;
  const days = formatDays(from, to).replace(" – ", " to ");
  return `${days}, ${count} ${count === 1 ? "day" : "days"}`;
}
