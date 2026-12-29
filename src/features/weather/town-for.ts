import { townIn } from "@/features/day-list/town";
import type { Activity } from "@/lib/database.types";
import { areaAround, readDestination } from "./areas";
import { plain } from "./regions";

type Plan = Pick<Activity, "title" | "location" | "category" | "status">;

/** "Mountain inn in Stowe" is in Stowe. */
const IN_TOWN =
  /\b(?:in|near)\s+(\p{Lu}[\p{L}'’.-]*(?:\s+\p{Lu}[\p{L}'’.-]*){0,2})\s*$/u;

/**
 * The town a trip's weather is for. What someone typed, unless that is a
 * whole state: then the town of where they stay, or else of a plan there.
 */
export function townFor(place: string, plans: Plan[]): string {
  const { area } = readDestination(place);
  if (!area) return place;
  const counted = plans.filter(({ status }) => status !== "skipped");
  const stays = counted.filter(({ category }) => category === "lodging");
  // An airport or a stop on the way is often in the state, but not the trip.
  const others = counted.filter(
    ({ category }) => category !== "lodging" && category !== "travel",
  );
  for (const plan of [...stays, ...others]) {
    const town = townOf(plan, area.name);
    if (town) return town;
  }
  return place;
}

function townOf({ location, title }: Plan, state: string): string | null {
  const isState = (words: string) => {
    const around = areaAround(words);
    return around !== null && plain(around.name) === plain(state);
  };
  const written = townIn(location);
  // An address in another state says nothing about this one.
  if (written) return isState(readDestination(written).within) ? written : null;

  const parts = (location ?? "")
    .split(",")
    .map((part) => part.replace(/\b\d{5}(?:-\d{4})?\s*$/, "").trim());
  // "Mountain Road, Stowe, Vermont 05672"
  const at = parts.findIndex((part, i) => i > 0 && isState(part));
  if (at > 0 && !/\d/.test(parts[at - 1])) return `${parts[at - 1]}, ${state}`;

  const town = [location, title]
    .map((words) => IN_TOWN.exec(words ?? "")?.[1])
    .find((name) => name && !readDestination(name).area);
  return town ? `${town}, ${state}` : null;
}

/** The states a trip names without a town in them, so without weather. */
export function withoutTown(places: string[], plans: Plan[]): string | null {
  return (
    places
      .map((place) => readDestination(townFor(place, plans)).area?.name)
      .find(Boolean) ?? null
  );
}
