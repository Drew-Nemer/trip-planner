import type { Scene } from "@/features/pictures/scenery";
import type { Shore } from "./land";

type Ground = {
  shore: Shore;
  /** What the path lies in, right beside it: lighter first. */
  edge: readonly [string, string];
  /** Houses or tall trees that reach up to where the words are. */
  tall?: true;
};

const SNOW: Ground = { shore: "land", edge: ["#dbe7ee", "#c3d5df"] };
const GRASS: Ground = { shore: "land", edge: ["#dbe5cd", "#c3d3b2"] };
const SAND: Ground = { shore: "land", edge: ["#efdcb9", "#dcc398"] };
const STONE: Ground = {
  shore: "land",
  edge: ["#e6dfd2", "#cfc5b4"],
  tall: true,
};

/** The ground in each of the pictures in `public/scenery`. */
export const GROUND_OF: Record<Scene, Ground> = {
  "snowy-mountains": SNOW,
  "snowy-city": { ...SNOW, tall: true },
  "snowy-forest": SNOW,
  mountains: GRASS,
  forest: GRASS,
  countryside: GRASS,
  lake: { ...GRASS, shore: "water" },
  beach: { ...SAND, shore: "water" },
  desert: SAND,
  city: STONE,
  brownstones: STONE,
  "old-town": STONE,
  downtown: { ...STONE, edge: ["#e4e2dd", "#ccc9c3"] },
  "harbor-city": { ...STONE, shore: "water" },
};
