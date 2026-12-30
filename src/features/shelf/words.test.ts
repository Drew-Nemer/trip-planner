import { describe, expect, it } from "vitest";
import { withLostTime } from "./words";

const words = "Dessert is on Saturday, after Fireworks";
const eight = { start_time: "20:00:00" };
const none = { start_time: null };

describe("a plan that was put somewhere", () => {
  it("says which time it has lost", () => {
    expect(withLostTime(words, eight, none)).toBe(
      "Dessert is on Saturday, after Fireworks. No longer at 8 PM",
    );
  });

  it("says nothing of a time it kept, or never had", () => {
    expect(withLostTime(words, eight, eight)).toBe(words);
    expect(withLostTime(words, none, none)).toBe(words);
  });
});
