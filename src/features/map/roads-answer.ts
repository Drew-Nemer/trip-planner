/** What the map gets back when it asks for the shapes of its roads. */
export type RoadsAnswer = {
  /** By `legKey`, as `readLine` reads them. */
  found: Record<string, string>;
  /** The ones without a road, or without an answer. */
  failed: string[];
};
