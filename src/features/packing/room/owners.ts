import type { Bag, Person } from "@/lib/database.types";

/** Deep enough for a white letter, and apart from the green and red of done. */
const COLORS = ["#a85a74", "#426079", "#7e5685", "#8a6a52", "#5f6d33"];

export type OwnerMark = { letters: string; color: string; name: string };

/**
 * The label sewn into each person's clothes: a color and their first letter,
 * or two letters where someone else starts with the same one.
 */
export function ownerMarks(people: Person[]): Map<string, OwnerMark> {
  const first = (name: string) => name.trim().charAt(0).toUpperCase();
  return new Map(
    people.map(({ id, name }, at) => {
      const same = people.some(
        (one) => one.id !== id && first(one.name) === first(name),
      );
      const letters = same
        ? first(name) + name.trim().charAt(1).toLowerCase()
        : first(name);
      return [id, { letters, color: COLORS[at % COLORS.length], name }];
    }),
  );
}

/** Only a bag that several people share has to say whose things are in it. */
export function marksIn(
  bag: Pick<Bag, "person_id">,
  people: Person[],
): Map<string, OwnerMark> {
  return bag.person_id || people.length < 2 ? new Map() : ownerMarks(people);
}
