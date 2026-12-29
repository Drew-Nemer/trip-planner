import type { Activity, Person } from "@/lib/database.types";
import { goersByName } from "./goers-by-name";

/**
 * Who goes to a plan: people's ids, or null for everyone. Nobody is ever
 * asked, so null is the usual answer.
 */
export type GoersOf = (
  plan: Pick<Activity, "id" | "title" | "goers">,
) => readonly string[] | null;

type Look = { person_id: string | null; plans: Pick<Activity, "id">[] };

/** What a rule about one person's day uses when it is not told who goes. */
export const EVERYONE: GoersOf = () => null;

/**
 * Whether two plans are for different people. Those can run side by side:
 * one is not late for the other, and nobody has to choose.
 */
export function apart(
  one: readonly string[] | null,
  other: readonly string[] | null,
): boolean {
  if (!one?.length || !other?.length) return false;
  return !one.some((id) => other.includes(id));
}

/**
 * Who goes, as far as the looks tell: whoever wears something picked for the
 * plan. A look that is nobody's in particular could be anyone's, so then it
 * is everyone.
 */
export function goersByLooks(
  outfits: Look[],
): (plan: Pick<Activity, "id">) => readonly string[] | null {
  const wearers = new Map<string, Set<string | null>>();
  for (const { person_id, plans } of outfits) {
    for (const { id } of plans) {
      const seen = wearers.get(id) ?? new Set();
      wearers.set(id, seen.add(person_id));
    }
  }
  return ({ id }) => {
    const found = [...(wearers.get(id) ?? [])];
    const known = found.filter((person) => person !== null);
    return known.length > 0 && known.length === found.length ? known : null;
  };
}

/**
 * Who goes to each plan: whoever was picked for it, else the names it starts
 * with, as in "Sam: kayaks", else whoever has a look for it.
 */
export function goersIn(
  people: Pick<Person, "id" | "name">[],
  outfits: Look[],
): GoersOf {
  const byName = goersByName(people);
  const byLooks = goersByLooks(outfits);
  return (plan) => plan.goers ?? byName(plan) ?? byLooks(plan);
}
