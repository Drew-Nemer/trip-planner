import type { Person } from "@/lib/database.types";

/** Stands in for a person's id to mean "one for each person". */
export const EACH_PERSON = "each";

export type PersonGroup<T> = { key: string; label: string; items: T[] };

/**
 * Sorts things into one group per person, in the order the people were
 * added, with whatever belongs to nobody in particular last. Empty groups
 * are left out.
 */
export function groupByPerson<T extends { person_id: string | null }>(
  items: T[],
  people: Person[],
  /** What to call the things that belong to nobody: "Shared", "Anyone". */
  unowned: string,
): PersonGroup<T>[] {
  const known = new Set(people.map((person) => person.id));
  return [
    ...people.map((person) => ({
      key: person.id,
      label: person.name,
      items: items.filter((item) => item.person_id === person.id),
    })),
    {
      key: "unowned",
      label: unowned,
      items: items.filter(
        (item) => item.person_id === null || !known.has(item.person_id),
      ),
    },
  ].filter((group) => group.items.length > 0);
}
