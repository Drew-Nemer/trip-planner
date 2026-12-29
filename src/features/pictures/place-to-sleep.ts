import type { StaticImageData } from "next/image";
import type { Activity } from "@/lib/database.types";
import { planBuilding } from "./buildings";
import hotel from "./buildings/hotel.webp";
import house from "./buildings/house.webp";
import lodge from "./buildings/lodge.webp";
import pines from "./objects/pines.webp";

/** What stands for each building a stay can be. Nobody camps in one. */
const STAYS: Record<string, StaticImageData> = { hotel, lodge, trail: pines };

/**
 * Where they sleep, standing up, by what it is called: a hotel, a lodge, or
 * else a house, which home is too.
 */
export function placeToSleep(
  place: Pick<Activity, "title"> & Partial<Pick<Activity, "location">>,
): StaticImageData {
  const building = planBuilding({ ...place, category: "lodging" });
  return STAYS[building ?? ""] ?? house;
}
