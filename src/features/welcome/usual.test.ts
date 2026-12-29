import { describe, expect, it } from "vitest";
import { usualThings } from "./usual";

const form = (entries: [string, string][]) => {
  const data = new FormData();
  for (const [name, value] of entries) data.append(name, value);
  return data;
};

describe("usualThings", () => {
  it("reads the bags that were tapped", () => {
    const picked = usualThings(
      form([
        ["bag", "suitcase"],
        ["bag", "toiletry"],
      ]),
    );
    expect(picked).toEqual({ bags: ["suitcase", "toiletry"], pets: [] });
  });

  it("reads a pet's kind with its name", () => {
    const picked = usualThings(
      form([
        ["pet", "cat"],
        ["pet_name_cat", " Mochi "],
        ["pet_name_dog", "left over from a dog that was untapped"],
      ]),
    );
    expect(picked.pets).toEqual([{ kind: "cat", name: "Mochi" }]);
  });

  it("calls a pet without a name by its kind", () => {
    const picked = usualThings(
      form([
        ["pet", "dog"],
        ["pet_name_dog", "  "],
      ]),
    );
    expect(picked.pets).toEqual([{ kind: "dog", name: "Dog" }]);
  });

  it("leaves out anything that is not a kind it knows, and repeats", () => {
    const picked = usualThings(
      form([
        ["bag", "spaceship"],
        ["bag", "tote"],
        ["bag", "tote"],
        ["pet", "constructor"],
      ]),
    );
    expect(picked).toEqual({ bags: ["tote"], pets: [] });
  });

  it("is nothing at all when nothing was tapped", () => {
    expect(usualThings(form([]))).toEqual({ bags: [], pets: [] });
  });
});
