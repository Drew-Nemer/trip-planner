import type { Kept } from "@/components/kept-typing";
import { ADDS, type Adds } from "./adding";

/** What is typed in the panel for each thing it adds. */
export type Lines = Partial<Record<Adds, string>>;

/** The name a trip's lines are kept under on this phone: see `keepTyped`. */
export const linesOf = (tripId: string) => `add-${tripId}`;

/** As one text, with the picture that was on. Nothing typed is no text. */
export function packLines(adds: Adds, lines: Lines): string {
  const typed = ADDS.filter((one) => lines[one]?.trim()).map((one) => [
    one,
    lines[one],
  ]);
  if (typed.length === 0) return "";
  return JSON.stringify({ adds, lines: Object.fromEntries(typed) });
}

export function unpackLines(kept: Kept | null): { adds: Adds; lines: Lines } {
  try {
    const { adds, lines } = JSON.parse(kept?.text ?? "");
    const on = ADDS.find((one) => one === adds) ?? "plan";
    const typed = ADDS.filter((one) => typeof lines[one] === "string");
    return {
      adds: on,
      lines: Object.fromEntries(typed.map((one) => [one, lines[one]])),
    };
  } catch {
    return { adds: "plan", lines: {} };
  }
}
