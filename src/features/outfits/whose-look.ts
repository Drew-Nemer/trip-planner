import { goersByName } from "@/features/itinerary/goers-by-name";
import type { Activity, Person } from "@/lib/database.types";

/**
 * Whose look a tap on a plan is about, so that nobody is asked first: someone
 * who goes and has nothing to wear for it yet. Whoever's things were on
 * screen last comes first, then whoever has looks on this trip at all.
 * Null when the household has not added any people.
 */
export function whoseLook({
  plan,
  people,
  looks,
  worn,
  asked,
}: {
  plan: Pick<Activity, "title" | "goers">;
  people: Pick<Person, "id" | "name">[];
  /** Everyone's looks on the trip. */
  looks: { id: string; person_id: string | null }[];
  /** Ids of those worn for this plan. */
  worn: string[];
  /** The person whose things were on screen last. */
  asked?: string | null;
}): string | null {
  const goes = plan.goers ?? goersByName(people)(plan);
  const going = people.filter(({ id }) => !goes || goes.includes(id));
  const dressed = new Set(
    looks.filter(({ id }) => worn.includes(id)).map((look) => look.person_id),
  );
  const bare = going.filter(({ id }) => !dressed.has(id));
  const from = bare.length > 0 ? bare : going.length > 0 ? going : people;
  const found =
    from.find(({ id }) => id === asked) ??
    from.find(({ id }) => looks.some((look) => look.person_id === id)) ??
    from[0];
  return found?.id ?? null;
}
