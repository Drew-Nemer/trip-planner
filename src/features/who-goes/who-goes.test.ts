import { describe, expect, it } from "vitest";
import { goersIn } from "@/features/itinerary/goers";
import { afterTap, goesTo, saidGoers, wornAt } from "./who-goes";

const sam = { id: "sam", name: "Sam" };
const alex = { id: "alex", name: "Alex" };
const both = [sam, alex];
const plan = (title: string, goers: string[] | null = null) => ({
  id: "plan",
  title,
  goers,
});

describe("saidGoers", () => {
  const said = saidGoers(both);
  it("is everyone until somebody says otherwise", () => {
    expect(said(plan("Dinner"))).toBeNull();
  });
  it("takes a tap over the name of the plan", () => {
    expect(said(plan("Sam: kayaks"))).toEqual(["sam"]);
    expect(said(plan("Sam: kayaks", ["alex"]))).toEqual(["alex"]);
  });
  it("ignores somebody who is no longer there", () => {
    expect(said(plan("Dinner", ["sam", "gone"]))).toEqual(["sam"]);
    expect(said(plan("Dinner", ["gone"]))).toBeNull();
  });
});

describe("goesTo", () => {
  it("is true for everyone, and for looks that are nobody's", () => {
    expect(goesTo(null, "sam")).toBe(true);
    expect(goesTo(["sam"], null)).toBe(true);
    expect(goesTo(["sam"], "sam")).toBe(true);
    expect(goesTo(["sam"], "alex")).toBe(false);
  });
});

describe("wornAt", () => {
  it("leaves out the look of whoever stays away", () => {
    const isWorn = wornAt(both);
    const ski = plan("Ski", ["sam"]);
    expect(isWorn(ski, { person_id: "sam" })).toBe(true);
    expect(isWorn(ski, { person_id: "alex" })).toBe(false);
    expect(isWorn(plan("Ski"), { person_id: "alex" })).toBe(true);
  });
  it("keeps a look that is nobody's, or whose owner was deleted", () => {
    const isWorn = wornAt(both);
    const ski = plan("Ski", ["sam"]);
    expect(isWorn(ski, { person_id: null })).toBe(true);
    expect(isWorn(ski, { person_id: "gone" })).toBe(true);
  });
});
describe("afterTap", () => {
  const goersOf = goersIn(both, []);
  const tap = (one: ReturnType<typeof plan>, id: string, of = goersOf) =>
    afterTap(one, both, of, id);

  it("takes somebody off and puts them back", () => {
    expect(tap(plan("Ski"), "sam")).toEqual(["alex"]);
    expect(tap(plan("Ski", ["alex"]), "sam")).toBeNull();
  });
  it("never leaves nobody going", () => {
    expect(tap(plan("Ski", ["alex"]), "alex")).toBeUndefined();
  });
  it("writes everyone out where the name says it is one person's", () => {
    expect(tap(plan("Sam: kayaks"), "alex")).toEqual(["sam", "alex"]);
  });
  it("writes everyone out where only one of them has a look for it", () => {
    const dressed = goersIn(both, [
      { person_id: "sam", plans: [{ id: "plan" }] },
    ]);
    expect(tap(plan("Dinner", ["sam"]), "alex", dressed)).toEqual([
      "sam",
      "alex",
    ]);
  });
  it("lets go of somebody who was deleted", () => {
    expect(tap(plan("Ski", ["alex", "gone"]), "sam")).toBeNull();
  });
});
