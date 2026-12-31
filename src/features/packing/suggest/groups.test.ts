import { describe, expect, it } from "vitest";
import { groupsOf } from "./groups";
import type { Suggestion } from "./suggest";

const idea = (name: string, more: Partial<Suggestion> = {}): Suggestion => ({
  name,
  quantity: 1,
  why: null,
  group: "everyday",
  shared: false,
  typed: name,
  often: null,
  isExtra: false,
  ...more,
});
const seen = (found: Suggestion[]) =>
  groupsOf(found).map(({ label, most, more }) => [
    label,
    most.map(({ name }) => name),
    more.length,
  ]);

describe("groupsOf", () => {
  const few = [
    idea("Lip balm", { group: "weather" }),
    idea("Ski poles", { group: "weather", isExtra: true }),
    idea("Goggles", { group: "plans" }),
    idea("Snacks", { group: "journey" }),
  ];

  it("lays a few ideas together, and keeps the rest under what they are", () => {
    expect(seen(few)).toEqual([
      ["For this trip", ["Lip balm", "Goggles", "Snacks"], 0],
      ["For the weather", [], 1],
    ]);
  });

  it("sorts many of them by what they are for", () => {
    const many = [1, 2, 3, 4, 5, 6].map((at) =>
      idea(`Plan ${at}`, { group: "plans" }),
    );
    expect(seen([...few, ...many]).map(([label]) => label)).toEqual([
      "For the weather",
      "For your plans",
      "For the way there",
    ]);
  });

  it("has no heading for ideas when there are none", () => {
    expect(
      seen([idea("Ski poles", { group: "weather", isExtra: true })]),
    ).toEqual([["For the weather", [], 1]]);
  });
});
