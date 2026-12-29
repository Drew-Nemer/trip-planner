import type { OutfitView } from "@/features/outfits/queries";
import type { Activity, Person } from "@/lib/database.types";

/**
 * Who comes along on a trip. Nobody is asked: it is everyone, unless every
 * plan there is says who goes to it and someone is never among them.
 */
export function whoComes<Someone extends Pick<Person, "id">>(
  people: Someone[],
  plans: Pick<Activity, "goers" | "status">[],
): Someone[] {
  const firm = plans.filter(({ status }) => status !== "skipped");
  if (firm.length === 0 || firm.some(({ goers }) => !goers)) return people;
  const named = new Set(firm.flatMap(({ goers }) => goers ?? []));
  const coming = people.filter(({ id }) => named.has(id));
  return coming.length > 0 ? coming : people;
}

type Worn = Pick<OutfitView, "person_id" | "day" | "day_place" | "plans">;

/** Sorts by the clock: "2027-01-01 0930". A look for no day comes last. */
function firstWorn({ day, day_place, plans }: Worn): string {
  const times = plans.map(
    (plan) => `${plan.day} ${(plan.start_time ?? "24:00").slice(0, 5)}`,
  );
  if (day) {
    const minutes = day_place ?? 0;
    const hour = String(Math.floor(minutes / 60)).padStart(2, "0");
    times.push(`${day} ${hour}:${String(minutes % 60).padStart(2, "0")}`);
  }
  return times.sort()[0] ?? "9999";
}

/**
 * What someone wears first on a trip: how they stand in its picture. A look
 * that is for nobody in particular is that of `lead`, the one the trip's
 * other pages show it on.
 */
export function firstLook<Outfit extends Worn>(
  outfits: Outfit[],
  personId: string,
  lead: string | undefined,
): Outfit | undefined {
  return outfits
    .filter(({ person_id }) => (person_id ?? lead) === personId)
    .map((outfit) => ({ outfit, at: firstWorn(outfit) }))
    .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))[0]?.outfit;
}
