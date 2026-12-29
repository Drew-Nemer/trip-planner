import type { StaticImageData } from "next/image";
import bus from "./standing/bus.webp";
import car from "./standing/car.webp";
import gondola from "./standing/gondola.webp";
import plane from "./standing/plane.webp";
import ship from "./standing/ship.webp";
import signpost from "./standing/signpost.webp";
import taxi from "./standing/taxi.webp";
import train from "./standing/train.webp";
import type { PlanSubject } from "./subjects";

/**
 * A thing that stands on the ground, its foot on the lower edge of the
 * picture. `tall` is its height as a share of a person's.
 */
export type Standing = { image: StaticImageData; tall: number };

const vehicle = (image: StaticImageData): Standing => ({ image, tall: 0.42 });

/** What a ride looks like on the road. */
export const RIDES: Partial<Record<PlanSubject, Standing>> = {
  travel: vehicle(car),
  plane: vehicle(plane),
  train: vehicle(train),
  bus: vehicle(bus),
  taxi: vehicle(taxi),
  ferry: { image: ship, tall: 0.5 },
  walk: { image: signpost, tall: 0.6 },
  gondola: { image: gondola, tall: 0.6 },
};
