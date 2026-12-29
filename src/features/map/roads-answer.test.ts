import { describe, expect, it } from "vitest";
import { keptAmong, withAnswer } from "./roads-answer";

const [A, B, C] = ["1,1>2,2", "2,2>3,3", "3,3>4,4"];

describe("asking for roads", () => {
  const before = { found: { [A]: "a" }, failed: [B] };

  it("stops where an answer brings nothing new", () => {
    expect(withAnswer(before, { found: {}, failed: [] })).toBe(before);
    expect(withAnswer(before, { found: { [A]: "a" }, failed: [B] })).toBe(
      before,
    );
  });

  it("goes on with what is new", () => {
    expect(withAnswer(before, { found: { [C]: "c" }, failed: [] })).toEqual({
      found: { [A]: "a", [C]: "c" },
      failed: [B],
    });
    expect(withAnswer(before, { found: {}, failed: [B, C] })).toEqual({
      found: { [A]: "a" },
      failed: [B, C],
    });
  });

  it("gets the roads that were found since, there or back", () => {
    const kept = new Map([
      [A, "a"],
      ["3,3>2,2", "b"],
    ]);
    expect(keptAmong([A, B, C], kept)).toEqual({ [A]: "a", "3,3>2,2": "b" });
    expect(keptAmong([C], kept)).toEqual({});
  });
});
