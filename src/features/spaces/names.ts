/** What someone is called until they say, or Google says, their name. */
export const NO_NAME = "Me";

/** The longest name a household can have, as the database checks it. */
const NAME_LENGTH = 80;

/**
 * What a household is called until someone renames it: after the people in
 * it. Working it out again from the same people says whether it still has
 * that name, so it can follow when one of them changes theirs.
 */
export function householdName(people: string[]): string {
  const known = people.filter((name) => name !== NO_NAME);
  if (known.length === 0) return "My trips";
  const together = known.join(" & ");
  const name = people.includes(NO_NAME)
    ? `My trips with ${together}`
    : `${together}’s trips`;
  return name.slice(0, NAME_LENGTH);
}

/** Whether two typed names mean the same person: "kim" and "Kim " do. */
export function sameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}
