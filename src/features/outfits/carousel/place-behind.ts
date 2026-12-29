import {
  BUILDINGS,
  type BuildingName,
} from "@/features/pictures/building-files";
import { planBuilding } from "@/features/pictures/buildings";
import type { Light } from "@/features/pictures/scene-files";
import { type Scene, sceneryFor } from "@/features/pictures/scenery";
import type { SunTimes } from "@/features/sky/sun";
import type { Activity } from "@/lib/database.types";

/** What is behind her: where a look goes, and at what time of day. */
export type Behind = {
  scene: Scene;
  light: Light;
  /** The plan's building, where the scenery is not the place itself. */
  building: Building | null;
};

type Building = {
  picture: string;
  /** Only its lit windows, to lay over it in the evening. */
  lights: string | null;
  width: number;
  height: number;
};

/** Open places: a scenery of the same land already shows them. */
const IN_SCENERY: Partial<Record<BuildingName, Scene[]>> = {
  beach: ["beach"],
  trail: ["mountains", "snowy-mountains", "forest", "snowy-forest", "desert"],
  viewpoint: ["mountains", "snowy-mountains", "desert"],
};

/**
 * The scenery of one plan's place. The plan's own words come first: a beach
 * on a city trip is a beach. One that names no land, such as a dinner, is in
 * the scenery of wherever the trip is that day.
 */
export function sceneOf(
  plan: Pick<Activity, "title" | "location" | "status"> | null,
  there: Scene[],
): Scene {
  const around = there[0] ?? "countryside";
  if (!plan) return around;
  const own = sceneryFor({
    places: [],
    plans: [plan],
    snow: around.startsWith("snowy-") ? "lies" : "could",
  });
  if (own[0] === "countryside") return around;
  // The town the trip is in says better which kind of city it is.
  return own.includes("city") && there.includes("city") ? around : own[0];
}

/** Evening from sunset until the sun is up again. */
export const lightOf = (minutes: number, sun: SunTimes): Light =>
  minutes >= sun.set || minutes < sun.rise ? "evening" : "day";

/** Which building a plan is in. None where the scenery is the place itself. */
export function buildingFor(
  plan: Activity | null,
  scene: Scene,
): BuildingName | null {
  const building = plan && planBuilding(plan);
  return building && !IN_SCENERY[building]?.includes(scene) ? building : null;
}

/** What is behind a look, with the files the browser needs for it. */
export function behind(
  plan: Activity | null,
  { scene, light }: Pick<Behind, "scene" | "light">,
): Behind {
  const name = buildingFor(plan, scene);
  if (!name) return { scene, light, building: null };
  const { day, snow, lights } = BUILDINGS[name];
  return {
    scene,
    light,
    building: {
      picture: (scene.startsWith("snowy-") ? snow : day).src,
      lights: light === "evening" ? lights.src : null,
      width: day.width,
      height: day.height,
    },
  };
}
