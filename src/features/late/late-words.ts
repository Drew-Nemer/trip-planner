/** What running late does, said in plain words. */
import type { PlanSlot } from "@/features/itinerary/slots";
import { formatDrive } from "@/features/travel/timing";
import { formatTime } from "@/lib/dates";
import type { LateMove, LateSkip, LateTight, LateTrouble } from "./late";

/** What changes on a plan: when it starts, or only when it is over. */
export function moveWords({ from, to }: Pick<LateMove, "from" | "to">): {
  was: string;
  is: string;
} {
  const time = (slot: PlanSlot) =>
    from.start_time === to.start_time
      ? `until ${formatTime(slot.end_time as string)}`
      : formatTime(slot.start_time as string);
  return { was: time(from), is: time(to) };
}

/**
 * Why something that doesn't wait is a problem. On a day when people do
 * different things, `names` are those of the ones who go to this.
 */
export function troubleWords(
  { why, title, at, arrive }: LateTrouble,
  names: string[] = [],
): string {
  const when = formatTime(at);
  const they = names.length > 0 ? `${names.join(" and ")} would` : "You’d";
  const there = `${they} be there at ${formatTime(arrive)}.`;
  switch (why) {
    case "booked":
      return `${title} is booked for ${when}. ${there}`;
    case "timetable":
      return `${title} leaves at ${when}. ${there}`;
    case "ride":
      return `The ride to ${title} leaves at ${when}. ${there}`;
    case "check-out":
      return `Check-out at ${title} is at ${when}. ${they} be ready at ${formatTime(arrive)}.`;
    case "midnight":
      return `${title} would run past midnight, so it stays where it is.`;
  }
}

export const tightWords = ({ title, left }: LateTight) =>
  left > 0
    ? `${title} still works, with ${formatDrive(left)} to spare.`
    : `${title} still works, with nothing to spare.`;

export const skipWords = ({ title, makes }: LateSkip) =>
  makes
    ? `Leave out ${title}, and you’re on time for ${makes.title} at ${formatTime(makes.at)}.`
    : `There’s no time for ${title} before that.`;

/** What the one button does. */
export function doWords(moves: LateMove[], skip: LateSkip | null): string {
  if (skip) return moves.length === 0 ? "Leave it out" : "Do that";
  return moves.length === 1 ? "Move it" : `Move these ${moves.length}`;
}

/** What is said once the plans were moved, and which ones were left alone. */
export function movedWords(moves: LateMove[], moved: string[]): string {
  const stayed = moves.filter(({ id }) => !moved.includes(id));
  if (stayed.length === moves.length) {
    return "These plans have changed since. Here is how they are now.";
  }
  const [one] = moves.filter(({ id }) => moved.includes(id));
  const says =
    moved.length === 1
      ? `${one.title} is now ${moveWords(one).is}.`
      : `${moved.length} plans moved.`;
  return stayed.length === 0
    ? says
    : `${says} ${stayed.map(({ title }) => title).join(", ")} had changed, so ${stayed.length === 1 ? "it" : "they"} stayed.`;
}
