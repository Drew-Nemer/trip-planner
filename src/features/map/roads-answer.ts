/** What the map gets back when it asks for the shapes of its roads. */
export type RoadsAnswer = {
  /** By `legKey`, as `readLine` reads them. */
  found: Record<string, string>;
  /** The ones without a road, or without an answer. */
  failed: string[];
};

/**
 * What is known after one more answer. One that brings nothing new gives back
 * the very same object: the map asks again after each change, and would never
 * stop asking.
 */
export function withAnswer(
  before: RoadsAnswer,
  { found, failed }: RoadsAnswer,
): RoadsAnswer {
  const hasFound = Object.keys(found).some((key) => !(key in before.found));
  const more = failed.filter((key) => !before.failed.includes(key));
  if (!hasFound && more.length === 0) return before;
  return {
    found: { ...before.found, ...found },
    failed: more.length > 0 ? [...before.failed, ...more] : before.failed,
  };
}

/**
 * The ones among them that are kept already, there or back: somebody else has
 * opened the map since this page was made, or it is an older copy of it.
 */
export function keptAmong(
  wanted: string[],
  kept: ReadonlyMap<string, string>,
): Record<string, string> {
  return Object.fromEntries(
    wanted.flatMap((key) => {
      const back = key.split(">").reverse().join(">");
      const known = [key, back].find((one) => kept.has(one));
      return known ? [[known, kept.get(known) ?? ""]] : [];
    }),
  );
}
