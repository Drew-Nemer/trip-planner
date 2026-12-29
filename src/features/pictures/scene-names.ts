import type { Scene } from "./scenery";

/** Every scene there is, under the name it is picked by, in that order. */
export const SCENE_NAMES: Record<Scene, string> = {
  "snowy-mountains": "Snowy peaks",
  mountains: "Mountains",
  beach: "Beach",
  city: "City",
  "snowy-city": "Snowy city",
  forest: "Forest",
  "snowy-forest": "Snowy woods",
  lake: "Lake",
  desert: "Desert",
  countryside: "Countryside",
  brownstones: "City street",
  "old-town": "Old town",
  downtown: "Downtown",
  "harbor-city": "Harbor",
};

export const SCENES = Object.keys(SCENE_NAMES) as Scene[];

/** A scene as it was kept, or null for none and for one we no longer have. */
export const readScene = (kept: string | null | undefined): Scene | null =>
  kept && Object.hasOwn(SCENE_NAMES, kept) ? (kept as Scene) : null;
