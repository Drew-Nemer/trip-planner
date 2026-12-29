import type { Person, PersonSex } from "@/lib/database.types";

/** No one alive was born before this, and a typo like 192 is caught. */
export const EARLIEST_BIRTH_YEAR = 1900;

/**
 * A year of birth as it was typed: null when left empty, and undefined when
 * it can't be right.
 */
export function readBirthYear(
  words: string,
  thisYear: number,
): number | null | undefined {
  if (!words.trim()) return null;
  const year = Number(words);
  return Number.isInteger(year) &&
    year >= EARLIEST_BIRTH_YEAR &&
    year <= thisYear
    ? year
    : undefined;
}

/** In the order they are offered. The empty value means "not set". */
export const SEX_CHOICES: { value: PersonSex | ""; label: string }[] = [
  { value: "", label: "Not set" },
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "other", label: "Another" },
];

/** A person's optional details as short facts, in the order they are shown. */
export function detailFacts(
  person: Pick<Person, "birth_year" | "sex">,
): string[] {
  const sex = SEX_CHOICES.find(
    (choice) => choice.value !== "" && choice.value === person.sex,
  );
  return [
    ...(person.birth_year ? [`Born ${person.birth_year}`] : []),
    ...(sex ? [sex.label] : []),
  ];
}

/**
 * The trips that are over, most recent first. A trip counts as over from the
 * day after its last day, by the calendar of whoever is looking.
 */
export function pastTrips<T extends { start_date: string; end_date: string }>(
  trips: T[],
  today: string,
): T[] {
  return trips
    .filter((trip) => trip.end_date < today)
    .sort(
      (a, b) =>
        b.end_date.localeCompare(a.end_date) ||
        b.start_date.localeCompare(a.start_date),
    );
}
