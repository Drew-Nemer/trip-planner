import { describe, expect, it } from "vitest";
import { looksFor, nextToDress, withClothes } from "./whose";

const look = (id: string, person_id: string | null, pieces = 1) => ({
  outfit: { id, person_id },
  pieces: Array.from({ length: pieces }),
});
const people = [{ id: "nora" }, { id: "theo" }];
const looks = [
  look("dinner", "nora"),
  look("brunch", "nora"),
  look("hike", "theo"),
  look("robe", null),
  look("started", "nora", 0),
];
const ids = (found: { outfit: { id: string } }[]) =>
  found.map(({ outfit }) => outfit.id);

describe("withClothes", () => {
  it("leaves out a look that was only started", () => {
    expect(withClothes(["started", "dinner"], looks)).toEqual(["dinner"]);
  });
  it("keeps one it knows nothing about", () => {
    expect(withClothes(["elsewhere"], looks)).toEqual(["elsewhere"]);
  });
});

describe("looksFor", () => {
  it("offers someone their own and nobody's", () => {
    expect(ids(looksFor("nora", looks, people))).toEqual([
      "dinner",
      "brunch",
      "robe",
    ]);
  });
  it("offers a deleted person's look to everyone", () => {
    const left = [...looks, look("old", "gone")];
    expect(ids(looksFor("theo", left, people))).toEqual([
      "hike",
      "robe",
      "old",
    ]);
  });
  it("offers every look when nobody is named", () => {
    expect(looksFor(null, looks, people)).toHaveLength(4);
  });
});

describe("nextToDress", () => {
  it("goes on to who has looks and none on", () => {
    expect(nextToDress(people, ["dinner"], looks, people)?.id).toBe("theo");
  });
  it("is done once everybody has one", () => {
    expect(nextToDress(people, ["dinner", "hike"], looks, people)).toBeNull();
  });
  it("counts a look of nobody's for everyone", () => {
    expect(nextToDress(people, ["robe"], looks, people)).toBeNull();
  });
  it("never asks someone without looks of their own", () => {
    const hers = looks.filter(({ outfit }) => outfit.person_id !== "theo");
    expect(nextToDress(people, ["dinner"], hers, people)).toBeNull();
  });
});
