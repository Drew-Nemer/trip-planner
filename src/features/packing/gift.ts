import type { QuickItem } from "./quick-add";

/**
 * "Maple syrup for Dad" is maple syrup, and it is for Dad. What follows "for"
 * is only a person when it is not a use or a time: "snacks for the train" and
 * "wine for later" stay as they were typed.
 */
const NOT_A_PERSON =
  /^(later|now|tonight|tomorrow|today|dinner|lunch|breakfast|dessert|home|work|school|free|sale|fun|decoration|two|\d+|(the|a|an|our|my)\s+(train|plane|flight|drive|car|bus|ferry|boat|road|way|trip|ride|house|home|kitchen|bathroom|bedroom|living room|office|garden|tree|wall|shelf|table|fridge|party|wedding|weekend|holidays?|beach|pool|snow|rain|cold|sun|hotel|room))\b/i;

/** Splits who a thing is for from its name, when a person is named. */
export function forWhom(name: string): { name: string; for: string | null } {
  const [, thing, whom] = /^(.*\S)\s+for\s+(\S.*)$/i.exec(name.trim()) ?? [];
  if (!thing || !whom || NOT_A_PERSON.test(whom)) return { name, for: null };
  const person = whom.replace(/[.!]+$/, "").slice(0, 40);
  return { name: thing, for: person[0].toUpperCase() + person.slice(1) };
}

/** The same for everything on a typed line. */
export const withWhom = (items: QuickItem[]) =>
  items.map((item) => ({ ...item, ...forWhom(item.name) }));
