import type { BuildingName } from "./building-files";
import { type PlanSubject, planPictures } from "./subjects";

/**
 * The building a plan walks to on the path. A way of travelling stops
 * somewhere too: a plane at the airport, a train at the station. A subject
 * that is left out takes its wider one's building.
 */
const AT: Partial<Record<PlanSubject, BuildingName>> = {
  travel: "garage",
  plane: "airport",
  train: "station",
  bus: "bus-stop",
  ferry: "pier",
  bike: "trail",
  walk: "trail",
  gondola: "ski",

  stay: "house",
  hotel: "hotel",
  inn: "lodge",
  cabin: "lodge",
  camping: "trail",

  meal: "restaurant",
  breakfast: "cafe",
  coffee: "cafe",
  patisserie: "patisserie",
  drinks: "bar",

  outing: "house",
  snow: "ski",
  skate: "rink",
  spa: "spa",
  museum: "museum",
  show: "theater",
  dance: "dance-hall",
  nightclub: "night-club",
  shopping: "shop",
  tour: "viewpoint",
  outdoors: "trail",
  park: "park",
  water: "beach",
  fire: "lodge",

  photo: "viewpoint",
  place: "house",
};

/**
 * Which building stands at the end of a plan's side path. Null for the parts
 * of a day that are not a place to go: waking up, getting ready, packing,
 * resting and sleeping happen wherever they are staying.
 */
export function planBuilding(
  plan: Parameters<typeof planPictures>[0],
): BuildingName | null {
  for (const subject of planPictures(plan)) {
    const building = AT[subject];
    if (building) return building;
  }
  return null;
}
