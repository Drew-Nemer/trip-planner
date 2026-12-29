import { describe, expect, it } from "vitest";
import { guessBag } from "./where";

const bag = (id: string, kind: string, person_id: string | null = null) => ({
  id,
  kind,
  person_id,
});
const suitcase = bag("suitcase", "suitcase", "ava");
const shared = bag("shared", "toiletry");
const hers = bag("hers", "toiletry", "ava");
const his = bag("his", "toiletry", "ben");

describe("guessBag", () => {
  it("sends a toothbrush to the toiletry bag, and a sweater not", () => {
    const bags = [suitcase, shared];
    expect(guessBag("Toothbrush", suitcase, bags, "ava")).toBe(shared);
    expect(guessBag("Toothbrush", null, bags, null)).toBe(shared);
    expect(guessBag("Wool sweater", suitcase, bags, "ava")).toBe(suitcase);
    expect(guessBag("Wool sweater", null, bags, null)).toBe(null);
  });

  it("takes someone's own before a shared one, and never another person's", () => {
    const bags = [suitcase, his, shared, hers];
    expect(guessBag("Toothpaste", suitcase, bags, "ava")).toBe(hers);
    expect(guessBag("Toothpaste", suitcase, bags, null)).toBe(hers);
    expect(guessBag("Toothpaste", suitcase, [suitcase, his], "ava")).toBe(
      suitcase,
    );
  });

  it("leaves everything typed into a toiletry bag there", () => {
    expect(guessBag("Phone charger", hers, [suitcase, hers], "ava")).toBe(hers);
  });
});
