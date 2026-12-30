import { EACH_PERSON } from "@/features/spaces/by-person";

/** Whoever was picked last, on every line that things are typed into. */
const LAST_PERSON = "last-person";

/**
 * Whose the things are that someone types, until they say otherwise: their
 * own, on a phone that knows who uses it. Else whoever was picked last, and
 * someone alone needs no asking. Null is shared.
 */
export function usualPerson(
  people: { id: string; isMe?: boolean }[],
): string | null {
  const me = people.find(({ isMe }) => isMe) ?? null;
  if (me) return me.id;
  if (people.length === 1) return people[0].id;
  try {
    const kept = localStorage.getItem(LAST_PERSON);
    return kept === EACH_PERSON || people.some(({ id }) => id === kept)
      ? kept
      : null;
  } catch {
    return null;
  }
}

export function keepPerson(who: string | null) {
  try {
    localStorage.setItem(LAST_PERSON, who ?? "");
  } catch {
    // It is only asked again next time.
  }
}
