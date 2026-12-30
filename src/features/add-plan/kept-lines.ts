import { ADDS, type Adds } from "./adding";

/** What is typed in the panel for each thing it adds. */
export type Lines = Partial<Record<Adds, string>>;

/** The name a trip's lines are kept under on this phone: see `keepTyped`. */
export const linesOf = (tripId: string) => `add-${tripId}`;

/**
 * As one text, with the picture that was on, and the day a line was sent for.
 * Nothing typed is no text.
 */
export function packLines(adds: Adds, lines: Lines, day?: string): string {
  const typed = ADDS.filter((one) => lines[one]?.trim()).map((one) => [
    one,
    lines[one],
  ]);
  if (typed.length === 0) return "";
  return JSON.stringify({ adds, lines: Object.fromEntries(typed), day });
}

export function unpackLines(kept: { text: string } | null): {
  adds: Adds;
  lines: Lines;
  day?: string;
} {
  try {
    const { adds, lines, day } = JSON.parse(kept?.text ?? "");
    const on = ADDS.find((one) => one === adds) ?? "plan";
    const typed = ADDS.filter((one) => typeof lines[one] === "string");
    return {
      adds: on,
      lines: Object.fromEntries(typed.map((one) => [one, lines[one]])),
      day: typeof day === "string" ? day : undefined,
    };
  } catch {
    return { adds: "plan", lines: {} };
  }
}
