/** Which places to offer while a place is typed, and which one is meant. */
import type { Match } from "@/features/travel/match";
import { type KnownPlace, readPlace } from "./known";

/** Where a plan is: an address, or wherever they are staying, or neither. */
export type PlaceValue = {
  location: string | null;
  goes_to: "stay" | "home" | null;
};

/** More than this is a list to read, not a place to tap. */
const SHOWN = 5;

/** The words of a text, whatever its capitals, commas and accents. */
const wordsOf = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f’']/g, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

const plain = (text: string) => wordsOf(text).join(" ");

/** What the row says, and its whole address. */
const saidBy = ({ name, detail, choice }: KnownPlace) =>
  [name, detail, choice.location].filter((one) => one !== null);

/** True for the place a plan is at now. */
export const isAt = ({ choice }: KnownPlace, value: PlaceValue) =>
  choice.goes_to === value.goes_to &&
  // The address of a stay is filled in from the stay.
  (choice.goes_to !== null || choice.location === value.location);

/**
 * The known place that typed words stand for: "back to the hotel", "home",
 * or its name written out. Null for a new one.
 */
export function placeMeant(
  words: string,
  places: KnownPlace[],
): KnownPlace | null {
  const typed = plain(words);
  if (!typed) return null;
  const named = places.find((place) =>
    saidBy(place).some((said) => plain(said) === typed),
  );
  if (named) return named;
  const said = readPlace(words);
  return places.find(({ kind }) => kind === said?.goes_to) ?? null;
}

/** What to offer: the nearest ones, or those that fit once something is typed. */
export function placesFor(words: string, places: KnownPlace[]): KnownPlace[] {
  const typed = wordsOf(words);
  if (typed.length === 0) return places.slice(0, SHOWN);
  const meant = placeMeant(words, places);
  const fitting = places.filter((place) => {
    const said = saidBy(place).flatMap(wordsOf);
    return typed.every((word) => said.some((one) => one.startsWith(word)));
  });
  return [...new Set([...(meant ? [meant] : []), ...fitting])].slice(0, SHOWN);
}

/** "Hen House, 16 Main Street, Stowe, VT", with the name said once. */
export const addressOf = ({
  name,
  address,
}: Pick<Match, "name" | "address">) =>
  address.startsWith(name) ? address : `${name}, ${address}`;
