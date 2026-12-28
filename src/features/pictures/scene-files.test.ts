import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  horizonAt,
  type Light,
  lightAt,
  sceneFiles,
  scenePostcard,
} from "./scene-files";
import type { Scene } from "./scenery";

// A record, so that a scene added to the type has to be added here too.
const SCENES: Record<Scene, true> = {
  "snowy-mountains": true,
  "snowy-city": true,
  "snowy-forest": true,
  mountains: true,
  beach: true,
  city: true,
  lake: true,
  forest: true,
  desert: true,
  countryside: true,
  brownstones: true,
  "old-town": true,
  downtown: true,
  "harbor-city": true,
};
const LIGHTS: Light[] = ["day", "evening"];

describe("sceneFiles", () => {
  const named = (Object.keys(SCENES) as Scene[]).flatMap((scene) => [
    scenePostcard(scene),
    ...LIGHTS.flatMap((light) => Object.values(sceneFiles(scene, light))),
  ]);

  it("names a picture that exists for every scene, light and screen", () => {
    expect(named.filter((file) => !existsSync(`public${file}`))).toEqual([]);
  });

  it("leaves no picture in the folder that nothing can show", () => {
    expect(readdirSync("public/scenery").sort()).toEqual(
      named.map((file) => file.replace("/scenery/", "")).sort(),
    );
  });
});

describe("lightAt", () => {
  it("is evening from 5 PM until 6 AM", () => {
    expect(["06:00", "12:30", "16:59"].map(lightAt)).toEqual([
      "day",
      "day",
      "day",
    ]);
    expect(["17:00:00", "23:59", "00:00", "05:59"].map(lightAt)).toEqual([
      "evening",
      "evening",
      "evening",
      "evening",
    ]);
  });
});

describe("horizonAt", () => {
  it("matches where a browser puts it", () => {
    expect(horizonAt(390, 844)).toBe(300);
    expect(horizonAt(320, 568)).toBe(246);
    expect(horizonAt(820, 1180)).toBe(631);
    expect(horizonAt(1280, 800)).toBe(330);
    expect(horizonAt(1920, 1080)).toBe(495);
  });
});
