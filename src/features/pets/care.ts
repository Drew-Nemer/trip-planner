import type {
  Pet,
  PetCare,
  PetItem,
  PetList,
  TripPet,
  TripPetCheck,
} from "@/lib/database.types";
import { formatShortDay } from "@/lib/dates";
import { PET_KINDS } from "./kinds";

/** The three things that can happen to a pet on a trip, in the order offered. */
export const PET_CARE: Record<
  PetCare,
  { label: string; list: PetList | null }
> = {
  sitter: { label: "Sitter", list: "sitter" },
  along: { label: "Coming along", list: "travel" },
  skip: { label: "Not this trip", list: null },
};

export const PET_CARE_VALUES = Object.keys(PET_CARE) as PetCare[];

/** Whether pets show on a trip, and if not, which switch is off. */
export type PetsStanding = "on" | "household-off" | "trip-off";

/**
 * Pets show on a trip only while the household and the trip both have them
 * on. The household's switch is the wider one, so it is the reason given
 * when both are off.
 */
export function petsStanding(
  space: { pets_on: boolean },
  trip: { pets_on: boolean },
): PetsStanding {
  if (!space.pets_on) return "household-off";
  return trip.pets_on ? "on" : "trip-off";
}

/** What a pet has when nobody has said, for this trip or for the pet itself. */
const USUAL_CARE: PetCare = "sitter";

export type PetThing = PetItem & { ready: boolean };

/** One pet on one trip: what happens to it, and the list that goes with that. */
export type PetOnTrip = {
  pet: Pet;
  care: PetCare;
  /** Null when the pet needs nothing this trip. */
  list: PetList | null;
  things: PetThing[];
  /** How many things are still to get ready. */
  left: number;
};

/** Works out, for one trip, what each pet needs and what is already ready. */
export function layOutPetCare(
  pets: Pet[],
  items: PetItem[],
  tripPets: Pick<TripPet, "pet_id" | "care">[],
  checks: Pick<TripPetCheck, "pet_item_id">[],
): PetOnTrip[] {
  const careOf = new Map(tripPets.map((row) => [row.pet_id, row.care]));
  const ready = new Set(checks.map((check) => check.pet_item_id));
  return pets.map((pet) => {
    const care = careOf.get(pet.id) ?? pet.usual_care ?? USUAL_CARE;
    const { list } = PET_CARE[care];
    const things = items
      .filter((item) => item.pet_id === pet.id && item.list === list)
      .map((item) => ({ ...item, ready: ready.has(item.id) }));
    return {
      pet,
      care,
      list,
      things,
      left: things.filter((thing) => !thing.ready).length,
    };
  });
}

/** How far along the pets' things are, across every pet on the trip. */
export function petProgress(pets: PetOnTrip[]) {
  const total = pets.reduce((sum, { things }) => sum + things.length, 0);
  const left = pets.reduce((sum, pet) => sum + pet.left, 0);
  return { ready: total - left, total, done: total > 0 && left === 0 };
}

/** "Miso", "Miso and Bun", "Miso, Bun and Pip". */
export function nameList(names: string[]): string {
  if (names.length <= 2) return names.join(" and ");
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** One line on who is where: "Miso and Bun with a sitter · Rex coming along". */
export function whoIsWhere(pets: PetOnTrip[]): string {
  const names = (care: PetCare) =>
    pets.filter((pet) => pet.care === care).map(({ pet }) => pet.name);
  const parts = [
    names("sitter").length > 0 && `${nameList(names("sitter"))} with a sitter`,
    names("along").length > 0 && `${nameList(names("along"))} coming along`,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : "Nobody needs looking after";
}

/**
 * Splits what was typed into things: "food, litter; treats" is three. The
 * words are kept as typed, amounts included, since "6 cans" is the point.
 */
export function parseThings(input: string): string[] {
  const seen = new Set<string>();
  return input
    .split(/[,;\n]+/)
    .map((thing) => thing.trim().slice(0, 120))
    .filter((thing) => {
      const key = thing.toLowerCase();
      if (!thing || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((thing) => thing[0].toUpperCase() + thing.slice(1));
}

/** The things in `wanted` that a list does not already have, whatever the capitals. */
export function notYetListed(wanted: string[], listed: string[]): string[] {
  const have = new Set(listed.map((name) => name.trim().toLowerCase()));
  return wanted.filter((name) => !have.has(name.trim().toLowerCase()));
}

const NOTE_LABELS = [
  ["feeding", "Feeding"],
  ["medication", "Medication"],
  ["vet", "Vet"],
  ["notes", "Good to know"],
] as const satisfies readonly (readonly [keyof Pet, string])[];

/** A pet's care notes that have something in them, in the order they are read. */
export function careNotes(pet: Pet): { label: string; text: string }[] {
  return NOTE_LABELS.flatMap(([field, label]) => {
    const text = pet[field]?.trim();
    return text ? [{ label, text }] : [];
  });
}

/**
 * Everything a sitter needs, as plain words to paste into a message. Only
 * the pets a sitter is looking after are in it. Null when there are none.
 */
export function sitterMessage({
  start,
  end,
  pets,
  houseNotes,
}: {
  /** The trip's first and last day. */
  start: string;
  end: string;
  pets: PetOnTrip[];
  houseNotes: string | null;
}): string | null {
  const staying = pets.filter((pet) => pet.care === "sitter");
  if (staying.length === 0) return null;

  const away =
    start === end
      ? `Away ${formatShortDay(start)}`
      : `Away ${formatShortDay(start)} to ${formatShortDay(end)}`;
  const blocks = staying.map(({ pet, things }) =>
    [
      pet.kind === "other"
        ? pet.name.toUpperCase()
        : `${pet.name.toUpperCase()} (${PET_KINDS[pet.kind].label.toLowerCase()})`,
      ...careNotes(pet).map(({ label, text }) => `${label}: ${text}`),
      ...(things.length > 0
        ? [
            `What ${pet.name} needs:`,
            ...things.map((thing) => `- ${thing.name}`),
          ]
        : []),
    ].join("\n"),
  );
  const house = houseNotes?.trim();
  return [
    `Pet care\n${away}`,
    ...blocks,
    ...(house ? [`AROUND THE HOUSE\n${house}`] : []),
  ].join("\n\n");
}
