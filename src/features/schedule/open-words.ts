import type { CalendarDay } from "./calendar-plan";

/**
 * What is still missing, by the names its places in the page go by. A look
 * with nothing on yet that is for several plans is one thing to choose, so
 * only the first of them stands for it.
 */
export function findOpen(
  days: CalendarDay[],
  isUrgent: (day: string) => boolean,
): string[] {
  const started = new Set<string>();
  return days.flatMap(({ day, plans, isStayMissing }) => {
    const looks = plans.flatMap(({ key, isBare, worn: [look] }) => {
      if (!isBare || !isUrgent(day) || (look && started.has(look))) return [];
      if (look) started.add(look);
      return [`look ${key}`];
    });
    return isStayMissing ? [...looks, `stay ${day}`] : looks;
  });
}

/** What is open, in words: outfits, beds or some of both. */
export function openWords(open: string[]): string {
  const looks = open.filter((name) => name.startsWith("look ")).length;
  if (looks === 0)
    return open.length === 1 ? "night to book" : "nights to book";
  if (looks < open.length) return "to choose";
  return looks === 1 ? "outfit to choose" : "outfits to choose";
}
