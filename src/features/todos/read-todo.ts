import { readDay } from "@/features/add-plan/day-in-line";
import { addDays, eachDay } from "@/lib/dates";

/** How far ahead a date is looked for, so "June 1" is always the next one. */
const AHEAD = 364;

/** Says by when, and stands lost once the day itself has left the line. */
const BY = /^(?:by|before|due)$/i;

/** "1/2 gallon of milk" is no day. "Pay by 1/5" and "Pay the rent 1/5" are. */
const HALF = /(?<!\b(?:by|before|due|on)\s+)\b\d{1,2}\/\d{1,2}\b(?=\s*\S)/i;

/** What is to be done and by when, out of "Water the plants by Friday". */
export function readTodo(
  line: string,
  today: string,
): { title: string; due: string | null } {
  const text = line.trim();
  const as = { title: text, due: null };
  if (HALF.test(text)) return as;
  const { day, rest } = readDay(text, {
    days: eachDay(today, addDays(today, AHEAD)),
    near: today,
    today,
  });
  if (!day || !rest) return as;

  const before = text.split(/\s+/);
  const words = rest.split(/\s+/);
  let gap = 0;
  while (words[gap] && words[gap] === before[gap]) gap++;
  while (gap > 0 && BY.test(words[gap - 1])) words.splice(--gap, 1);
  const title = words.join(" ").replace(/[\s,;]+$/, "");
  return title ? { title, due: day } : as;
}
