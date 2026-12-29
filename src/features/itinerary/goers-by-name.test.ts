import { describe, expect, it } from "vitest";
import { goersByName } from "./goers-by-name";

const goers = goersByName([
  { id: "s", name: "Sam" },
  { id: "a", name: "Alex" },
]);

describe("goersByName", () => {
  it.each([
    ["Sam: kayaks", ["s"]],
    ["sam and Alex: kayaks", ["s", "a"]],
    ["Dinner", null],
    ["Tour: the old town", null],
    ["Sam's haircut", null],
  ])("%s", (title, expected) => {
    expect(goers({ title })).toEqual(expected);
  });
});
