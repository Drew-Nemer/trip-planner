import type { Activity, Person } from "@/lib/database.types";

/**
 * Who goes to a plan, by the names it starts with: "Sam: kayaks" is Sam's,
 * and "Sam and Alex: shops" is theirs. Null when no name is in front, which
 * says nothing about who goes.
 */
export function goersByName(people: Pick<Person, "id" | "name">[]) {
  const ids = new Map(
    people.map(({ id, name }) => [name.trim().toLowerCase(), id]),
  );
  return ({ title }: Pick<Activity, "title">): string[] | null => {
    const [before, ...rest] = title.split(":");
    if (rest.length === 0) return null;
    const found = before
      .toLowerCase()
      .split(/\s*(?:,|&|\+|\band\b)\s*/)
      .flatMap((name) => ids.get(name.trim()) ?? []);
    return found.length > 0 ? found : null;
  };
}
