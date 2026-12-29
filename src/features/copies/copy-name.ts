/** What a copy is called when it opens beside the household it was made of. */
export const nameOfCopy = (name: string, day: string) =>
  `${name.slice(0, 55)} (copy from ${day.slice(0, 12)})`;

/**
 * "Copy from Dec 28" for a household that is an opened copy, or null. Giving
 * it a name of its own makes it an ordinary household.
 */
export function copyLabel(name: string): string | null {
  const day = /\(copy from ([^()]+)\)$/.exec(name)?.[1];
  return day ? `Copy from ${day}` : null;
}
