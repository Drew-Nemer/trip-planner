// The arithmetic and wording behind the kit's counts, kept apart from the
// components so it can be tested without a browser.

/** Keeps a count a whole number between its smallest and largest value. */
export function clampCount(value: number, min = 1, max = 99): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/**
 * Reads a count somebody typed. Anything that is not a number leaves the
 * count as it was, so a stray letter never turns three pairs into one.
 */
export function parseCount(
  text: string,
  current: number,
  min = 1,
  max = 99,
): number {
  const digits = text.trim();
  if (!/^\d+$/.test(digits)) return current;
  return clampCount(Number(digits), min, max);
}

/**
 * How far along, in words. It says what is done out of how many, never a
 * percentage: "4 of 18 packed", then "All 18 packed" at the end. With
 * nothing to count it says nothing, and the list's empty state speaks.
 */
export function progressLabel(
  done: number,
  total: number,
  word = "done",
): string {
  if (total <= 0) return "";
  if (done >= total) return total === 1 ? `1 ${word}` : `All ${total} ${word}`;
  return `${Math.max(0, done)} of ${total} ${word}`;
}

/** The share that is done, from 0 to 1, safe when there is nothing to do. */
export function progressShare(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(1, Math.max(0, done / total));
}
