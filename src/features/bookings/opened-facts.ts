import type { Now } from "@/components/use-now";
import { cancelBy } from "@/features/itinerary/cancel-by";
import { addMinutes, stampAt } from "@/lib/clock";
import type { Activity } from "@/lib/database.types";
import { partySize, ticketDetails, withoutSize } from "./ticket-facts";

export type FactKind = "cancel" | "spot" | "who" | "entry" | "note";

/** One line of an opened ticket. */
export type Fact = {
  kind: FactKind;
  text: string;
};

/** "Maya, Theo and Alex". */
const listed = (names: string[]) =>
  names.length > 1
    ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
    : (names[0] ?? "");

/** The note without what the ticket already says: seats, for how many. */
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
      return withoutSize(kept.join(between));
    })
    .filter((line) => line.trim())
    .join("\n");
}

/** "$612", or "$84.50". */
export const money = (cost: number) =>
  `$${cost.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(cost) ? 0 : 2,
  })}`;

/**
 * What a ticket says besides what, when and where, a line for each thing, and
 * only what is new: that it can't be cancelled for free much longer, the room
 * or seat, who goes when not everyone does, what it takes to get in, and the
 * note. The rest is on the plan itself, behind "Edit".
 */
export function openedFacts(
  plan: Activity,
  who: string[],
  now: Now | null,
): Fact[] {
  const details = ticketDetails(plan.notes);
  const { cancel_day: day, cancel_time: time } = plan;
  const cancel =
    day && now
      ? cancelBy(
          plan.status,
          { day, time },
          addMinutes(stampAt(now.today, "00:00"), now.minutes),
        )
      : null;
  const entry = plan.entry?.trim();
  // "Table for 2" to get in, when "for 2" stands beside the time already.
  const isSaid = entry && partySize(plan.notes) && !withoutSize(entry);
  const facts: Record<FactKind, string | null> = {
    cancel: cancel && cancel.level !== "later" ? cancel.text : null,
    spot: details.join(", "),
    who: who.length > 0 ? `For ${listed(who)}` : null,
    entry: isSaid ? null : (entry ?? null),
    note: plan.notes && restOfNote(plan.notes, details),
  };
  return (Object.keys(facts) as FactKind[]).flatMap((kind) => {
    const text = facts[kind]?.trim();
    return text ? { kind, text } : [];
  });
}
