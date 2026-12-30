import { addDays, formatMonthDay, formatTime } from "@/lib/dates";

/** When Gmail was last looked through: "Checked 5:40 PM", "Checked Dec 28". */
export function checkedWords(at: string | null, today: string): string | null {
  const [, day, time] = at?.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/) ?? [];
  if (!day) return null;
  if (day === today) return `Checked ${formatTime(time)}`;
  return day === addDays(today, -1)
    ? "Checked yesterday"
    : `Checked ${formatMonthDay(day)}`;
}
