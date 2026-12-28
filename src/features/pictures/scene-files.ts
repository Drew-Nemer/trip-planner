import type { Scene } from "./scenery";

/** The light a scene is drawn in. */
export type Light = "day" | "evening";

/**
 * The light for a clock time, "HH:MM" in the trip's own time zone. Evening
 * runs from 5 PM to 6 AM all year: the app does not know when the sun sets.
 */
export function lightAt(time: string): Light {
  const hour = Number(time.slice(0, 2));
  return hour >= 17 || hour < 6 ? "evening" : "day";
}

/**
 * How far down the horizon sits, in pixels, once a scene fills a box of this
 * size, so that a path or a figure drawn over it can stand on the ground.
 */
export function horizonAt(width: number, height: number): number {
  const [w, h, horizon] = width >= height ? [1280, 800, 330] : [390, 844, 300];
  return Math.round(horizon * Math.max(width / w, height / h));
}

/** The small picture of a scene, 432 by 378, for choosing one from a list. */
export const scenePostcard = (scene: Scene) => `/scenery/${scene}-card.webp`;

/** The two pictures of a scene in one light. Show one of them, never both. */
export function sceneFiles(scene: Scene, light: Light = "day") {
  const suffix = light === "evening" ? "-evening" : "";
  return {
    /** 1170 by 2532. */
    phone: `/scenery/${scene}-phone${suffix}.webp`,
    /** 2560 by 1600. */
    computer: `/scenery/${scene}-desk${suffix}.webp`,
  };
}
