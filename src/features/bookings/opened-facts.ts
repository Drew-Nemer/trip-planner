import type { Now } from "@/components/use-now";
import { cancelBy } from "@/features/itinerary/cancel-by";
import { addMinutes, stampAt } from "@/lib/clock";
import type { Activity } from "@/lib/database.types";
import { partySize, ticketDetails } from "./ticket-facts";

export type FactKind = "who" | "spot" | "cancel" | "entry" | "note" | "cost";

/** One line of an opened ticket, told apart by its picture alone. */
export type Fact = {
  kind: FactKind;
  text: string;
  /** It asks to be done something about within days. */
  pressing: boolean;
};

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
export const money = (cost: number) =>
  `$${cost.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(cost) ? 0 : 2,
  })}`;

/**
 * What else is known about a booking, a line for each thing: who it is for,
 * the room or seat, until when it can be cancelled for free, what it takes
 * to get in, the note, and what it cost.
 */
export function openedFacts(
  plan: Activity,
  who: string[],
  now: Now | null,
): Fact[] {
  const size = partySize(plan.notes);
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
  const facts: Record<FactKind, string | null> = {
    who: listed(who) || (size ? `For ${size}` : null),
    spot: details.join(", "),
    cancel: cancel?.text ?? null,
    entry: plan.entry,
    note: plan.notes && restOfNote(plan.notes, details),
    cost: plan.cost === null ? null : money(Number(plan.cost)),
  };
  return (Object.keys(facts) as FactKind[]).flatMap((kind) => {
    const text = facts[kind]?.trim();
    const pressing = kind === "cancel" && cancel?.level !== "later";
    return text ? { kind, text, pressing } : [];
  });
}
