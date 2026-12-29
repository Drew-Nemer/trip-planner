import { describe, expect, it } from "vitest";
import { readTurnedDown, setTurnedDown } from "./turned-down";

function store() {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    only: () => [...kept.values()][0] ?? null,
  };
}

describe("turned down suggestions", () => {
  it("are kept for each person, and come back when asked", () => {
    const on = store();
    setTurnedDown(on, "trip", "her", "Toner", true);
    setTurnedDown(on, "trip", "her", "Belt", true);
    setTurnedDown(on, "trip", null, "Umbrella", true);
    expect(readTurnedDown(on.only(), "her")).toEqual(["Toner", "Belt"]);
    expect(readTurnedDown(on.only(), null)).toEqual(["Umbrella"]);
    expect(readTurnedDown(on.only(), "friend")).toEqual([]);

    setTurnedDown(on, "trip", "her", "Toner", false);
    expect(readTurnedDown(on.only(), "her")).toEqual(["Belt"]);
  });

  it("belong to one trip", () => {
    const on = store();
    setTurnedDown(on, "january", "her", "Toner", true);
    setTurnedDown(on, "june", "her", "Belt", true);
    expect(readTurnedDown(on.only(), "her")).toEqual(["Toner"]);
  });

  it("start afresh from a value that makes no sense", () => {
    for (const raw of ["{", "null", "[]", '{"her":7}', '{"her":[1]}']) {
      expect(readTurnedDown(raw, "her")).toEqual([]);
    }
  });
});
