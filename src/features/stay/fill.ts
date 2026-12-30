import type { ReadPlan } from "@/features/confirmations/read";
import type { PlanChange } from "@/features/itinerary/change-plan";
import type { Activity, Trip } from "@/lib/database.types";
import { addDays } from "@/lib/dates";

/** What a stay is told by, and what a confirmation can fill in about it. */
export type Stay = Pick<
  Activity,
  | "title"
  | "status"
  | "day"
  | "end_day"
  | "start_time"
  | "end_time"
  | "location"
  | "confirmation"
  | "phone"
  | "url"
  | "notes"
  | "cancel_day"
  | "cancel_time"
>;

export type StayFill = {
  /** What to save, as one change. Empty when the stay had it all already. */
  change: PlanChange;
  /** What it adds, in words: "the address". */
  added: string[];
  /** Other nights the confirmation gives, which are not taken over. */
  nights: { day: string; end_day: string } | null;
};

const KINDS =
  "hotel|motel|inn|lodge|lodging|hostel|airbnb|vrbo|rental|house|home|cabin|cottage|condo|apartment|resort|place|room|stay|accommodations?|reservation|booking";
/** "Hotel", "Our hotel", "Place to stay", "Check in at the lodge". */
const NO_NAME = new RegExp(
  `^(?:check(?:ing)?[ -]?in(?:to)?(?: (?:at|to))? ?)?(?:(?:the|our|my|a|an) )?(?:(?:${KINDS})\\b ?)*(?:to (?:stay|sleep))?$`,
  "i",
);

/** Whether a stay is only called what it is, and not which one. */
export const isUnnamed = (title: string) => NO_NAME.test(title.trim());

/**
 * What a confirmation adds to a stay that is already in the plan. A name, an
 * address, a number or a note someone typed always stands, and nothing is
 * wiped because the confirmation leaves it out.
 *
 * The days and times are different. Until a stay is booked they are a guess,
 * so then the confirmation's win. Once it is booked only empty times are
 * filled in, and other nights are told rather than taken over, as are nights
 * outside the trip.
 */
export function fillStay(
  stay: Stay,
  read: ReadPlan,
  trip: Pick<Trip, "start_date" | "end_date">,
): StayFill {
  const change: PlanChange = {};
  const added: string[] = [];
  const fill = <Field extends keyof PlanChange & keyof Stay & keyof ReadPlan>(
    field: Field,
    words: string,
    wins = false,
  ) => {
    const [is, found] = [stay[field], read[field]];
    if (found === null || (is !== null && !wins)) return;
    // The database says "15:00:00" where a confirmation says "15:00".
    if (is !== null && String(is).startsWith(String(found))) return;
    Object.assign(change, { [field]: found });
    added.push(words);
  };
  const isGuess =
    stay.confirmation === null &&
    (stay.status === "planned" || stay.status === "idea");

  if (isUnnamed(stay.title) && !isUnnamed(read.title)) {
    change.title = read.title;
    added.push("the name");
  }

  const nights =
    read.day !== null &&
    read.end_day !== null &&
    (read.day !== stay.day || read.end_day !== stay.end_day)
      ? { day: read.day, end_day: read.end_day }
      : null;
  // As far as `settle` lets a stay reach.
  const fits =
    nights !== null &&
    nights.day >= addDays(trip.start_date, -1) &&
    nights.end_day <= addDays(trip.end_date, 1);
  const moves = isGuess && fits;
  if (moves) {
    Object.assign(change, nights);
    added.push("the nights");
  }
  fill("start_time", "check-in", isGuess);
  fill("end_time", "check-out", isGuess);
  fill("location", "the address");
  fill("confirmation", "the booking number");
  fill("phone", "the phone number");
  fill("url", "the website");
  fill("cancel_day", "until when it’s free to cancel");
  if (change.cancel_day && read.cancel_time) {
    change.cancel_time = read.cancel_time;
  }
  fill("notes", "a note");
  // Whoever has a confirmation has booked it, with a number or without.
  if (isGuess) change.status = "booked";
  return { change, added, nights: moves ? null : nights };
}

/** Words that say nothing about which place it is. */
const ANY = new RegExp(
  `^(?:${KINDS}|hotels|inns|suites?|spa|the|and|near|with|night|nights|check|stay|staying|downtown|city|center|centre)$`,
  "i",
);
const tellingWords = (title: string) =>
  title
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 2 && !ANY.test(word));

/** "44 Elm Street, Woodstock, VT" and "44 Elm St" start the same. */
const doorOf = (location: string | null) =>
  /^\d+\s+\p{L}+/u.exec(location?.trim().toLowerCase() ?? "")?.[0] ?? null;

/**
 * Whether a confirmation is about a stay that is in the plan without its
 * number yet: for nights that overlap, and with a name or an address that
 * agrees, or with no name to go by at all.
 */
export function isAboutStay(
  stay: Stay & Pick<Activity, "category">,
  read: ReadPlan,
): boolean {
  if (stay.category !== "lodging" || read.category !== "lodging") return false;
  if (stay.confirmation !== null || read.day === null) return false;
  if (stay.status === "skipped" || stay.status === "done") return false;
  const ends = ({ day, end_day }: { day: string; end_day: string | null }) =>
    end_day ?? addDays(day, 1);
  const isThen =
    read.day < ends(stay) &&
    stay.day < ends({ day: read.day, end_day: read.end_day });
  if (!isThen) return false;
  const door = doorOf(stay.location);
  if (door && door === doorOf(read.location)) return true;
  if (isUnnamed(stay.title) || isUnnamed(read.title)) return true;
  const known = new Set(tellingWords(stay.title));
  return tellingWords(read.title).some((word) => known.has(word));
}

/** "Filled in the nights, the address and 3 more". */
export function filledWords({ change, added }: StayFill): string {
  if (added.length === 0) return change.status ? "Booked" : "Nothing new in it";
  const said = added.length > 3 ? added.slice(0, 2) : added.slice(0, -1);
  const last =
    added.length > 3 ? `${added.length - 2} more` : added[added.length - 1];
  return `Filled in ${said.length > 0 ? `${said.join(", ")} and ${last}` : last}`;
}
