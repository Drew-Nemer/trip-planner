import type { Activity } from "@/lib/database.types";
import { partySize, ticketDetails } from "./ticket-facts";

export type FactKind = "who" | "spot" | "entry" | "note" | "cost";

/** One line of an opened ticket, told apart by its picture alone. */
export type Fact = { kind: FactKind; text: string };

/** "Maya, Theo and Alex". */
const listed = (names: string[]) =>
  names.length > 1
    ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
    : (names[0] ?? "");

/** The note without what the ticket already says from it: seats, a coach. */
function restOfNote(notes: string, said: string[]): string {
  const isSaid = (part: string) => {
    const before = part.toLowerCase();
    const left = said.reduce(
      (words, detail) => words.replace(detail.toLowerCase(), ""),
      before,
    );
    return left !== before && !/[a-z0-9]/.test(left);
  };
  return notes
    .split("\n")
    .map((line) => {
      const between = line.includes(" · ") ? " · " : ". ";
      const kept = line.split(between).filter((part) => !isSaid(part));
      return kept.join(between);
    })
    .filter((line) => line.trim())
    .join("\n");
}

/** "$612", or "$84.50". */
const money = (cost: number) =>
  `$${cost.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(cost) ? 0 : 2,
  })}`;

/**
 * What else is known about a booking, a line for each thing: who it is for,
 * the room or seat, what it takes to get in, the note, and what it cost.
 */
export function openedFacts(plan: Activity, who: string[]): Fact[] {
  const size = partySize(plan.notes);
  const details = ticketDetails(plan.notes);
  const facts: Record<FactKind, string | null> = {
    who: listed(who) || (size ? `For ${size}` : null),
    spot: details.join(", "),
    entry: plan.entry,
    note: plan.notes && restOfNote(plan.notes, details),
    cost: plan.cost === null ? null : money(Number(plan.cost)),
  };
  return (Object.keys(facts) as FactKind[]).flatMap((kind) => {
    const text = facts[kind]?.trim();
    return text ? { kind, text } : [];
  });
}
