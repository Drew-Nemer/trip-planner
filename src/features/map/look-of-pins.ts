/** The pictures of the map: the same small buildings and rides as on the path. */
import type { StaticImageData } from "next/image";
import {
  BUILDINGS,
  type BuildingPicture,
} from "@/features/pictures/building-files";
import { planBuilding } from "@/features/pictures/buildings";
import { RIDES, type Standing } from "@/features/pictures/standing";
import { pickPicture, planPictures } from "@/features/pictures/subjects";
import type { Activity, TravelMode } from "@/lib/database.types";
import type { Halt } from "./track";

/** How large things are, on a phone and from tablet width up. */
export const SIZES = {
  phone: {
    /** How much smaller than their pictures the buildings are. */
    shrink: 0.105,
    /** How tall people are. */
    man: 74,
    /** Closer together than this, two places share a pin. */
    room: { across: 46, down: 74 },
    /** The widest a name is. */
    name: 104,
    /** How large its letters are, in rem: see `.name` in the style sheet. */
    letters: 0.78125,
  },
  wide: {
    shrink: 0.13,
    man: 94,
    room: { across: 56, down: 94 },
    name: 136,
    letters: 0.8125,
  },
};
export type Sizes = (typeof SIZES)["phone"];

/** The building at a halt. The hotel's own is where a day starts and ends. */
export function buildingAt(
  { stop, base }: Pick<Halt, "stop" | "base">,
  plans: Activity[],
): BuildingPicture {
  const plan = stop?.plan ?? plans.find(({ id }) => id === base?.planId);
  return BUILDINGS[(plan && planBuilding(plan)) ?? "house"];
}

const RIDE: Partial<Record<TravelMode, keyof typeof RIDES>> = {
  drive: "travel",
  ride: "taxi",
  shuttle: "bus",
  bus: "bus",
  train: "train",
  plane: "plane",
  ferry: "ferry",
};

/** What carries them along a way. Null on foot, where they walk themselves. */
export function rideOf(mode: TravelMode | null): Standing | null {
  const ride = mode && RIDE[mode];
  return (ride && RIDES[ride]) ?? null;
}

/** The picture of a halt on the strip of time: for a flight, the plane. */
export function stampAt(
  halt: Pick<Halt, "stop" | "base">,
  plans: Activity[],
): StaticImageData {
  const { stop } = halt;
  const isRide = stop?.plan.category === "travel" && !stop.checkOut;
  const ride = isRide && pickPicture(planPictures(stop.plan), RIDES);
  return ride ? ride.image : buildingAt(halt, plans).day;
}
