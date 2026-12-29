import type { Person } from "@/lib/database.types";

type Look = {
  outfit: { id: string; person_id: string | null };
  pieces: readonly unknown[];
};
type Someone = Pick<Person, "id">;

/** Ids of those with something on. One only started is nothing chosen yet. */
export function withClothes(worn: string[], looks: Look[]): string[] {
  const bare = new Set(
    looks
      .filter(({ pieces }) => pieces.length === 0)
      .map(({ outfit }) => outfit.id),
  );
  return worn.filter((id) => !bare.has(id));
}

/**
 * The looks somebody can pick from: their own with something on, and those
 * that belong to nobody in particular, which dress everyone. For nobody in
 * particular, every one there is.
 */
export function looksFor<T extends Look>(
  who: string | null,
  looks: T[],
  people: Someone[],
): T[] {
  const known = new Set(people.map(({ id }) => id));
  return looks.filter(
    ({ outfit: { person_id: owner }, pieces }) =>
      pieces.length > 0 &&
      (who === null || owner === who || !owner || !known.has(owner)),
  );
}

/**
 * Who is left to dress once somebody has picked: the next one going who has
 * nothing on for it yet, but has looks of their own. Nobody else is asked,
 * because not everyone on a trip plans what they wear.
 */
export function nextToDress<T extends Someone>(
  going: T[],
  worn: string[],
  looks: Look[],
  people: Someone[],
): T | null {
  return (
    going.find(
      ({ id }) =>
        looksFor(id, looks, people).every(
          ({ outfit }) => !worn.includes(outfit.id),
        ) &&
        looks.some(
          ({ outfit, pieces }) => outfit.person_id === id && pieces.length > 0,
        ),
    ) ?? null
  );
}
