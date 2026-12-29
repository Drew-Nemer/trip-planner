import { describe, expect, it } from "vitest";
import type { Bag } from "@/lib/database.types";
import { bagForLook, goesInto } from "./look-bag";

const bag = (id: string, kind: string, person_id: string | null = null) =>
  ({
    id,
    kind,
    person_id,
    name: id,
    color: null,
    pockets: [],
  }) as unknown as Bag;
const ins = (...ids: (string | null)[]) => ids.map((bag_id) => ({ bag_id }));

describe("bagForLook", () => {
  const bags = [
    bag("toiletries", "toiletry", "ava"),
    bag("carry-on", "carry_on", "ava"),
    bag("ava", "suitcase", "ava"),
    bag("ben", "suitcase", "ben"),
    bag("ours", "duffel"),
  ];
  it("is where most of the look is, or is meant for", () => {
    expect(bagForLook(ins("ours", "ava", "ours", null), bags, "ava")?.id).toBe(
      "ours",
    );
  });
  it("is the wearer's own suitcase while nothing has a bag", () => {
    expect(bagForLook(ins(null, null), bags, "ava")?.id).toBe("ava");
  });
  it("is a shared bag for someone without one, never another person's", () => {
    expect(bagForLook(ins(null), bags, "cleo")?.id).toBe("ours");
    expect(bagForLook(ins(null), bags, null)?.id).toBe("ours");
    expect(bagForLook(ins(null), [bags[3]], "ava")).toBeNull();
  });
  it("is none on a trip without bags, or with a bag that stayed home", () => {
    expect(bagForLook(ins("gone"), [], "ava")).toBeNull();
  });
});

describe("goesInto", () => {
  const open = bag("ava", "suitcase");
  it("keeps a piece in its own bag, unless it is put here by hand", () => {
    expect(goesInto({ bag_id: "tote" }, open, false)).toBe("tote");
    expect(goesInto({ bag_id: "tote" }, open, true)).toBe("ava");
    expect(goesInto({ bag_id: null }, open, false)).toBe("ava");
    expect(goesInto({ bag_id: null }, null, false)).toBeNull();
  });
});
