import { describe, expect, it } from "vitest";
import { planBefore, planChange } from "./plan-fields";

describe("planChange", () => {
  it("keeps only what was changed", () => {
    expect(planChange.parse({ title: " Harrison's " })).toEqual({
      title: "Harrison's",
    });
    expect(planChange.parse({})).toEqual({});
  });

  it("stores emptied text as nothing", () => {
    expect(planChange.parse({ notes: " ", location: "" })).toEqual({
      notes: null,
      location: null,
    });
  });

  it("makes a web address work, and refuses what isn't one", () => {
    expect(planChange.parse({ url: "resy.com/x" })).toEqual({
      url: "https://resy.com/x",
    });
    expect(planChange.safeParse({ url: "call them" }).success).toBe(false);
    expect(planChange.safeParse({ url: "javascript:alert(1)" }).success).toBe(
      false,
    );
  });

  it("takes no field it doesn't know", () => {
    expect(planChange.safeParse({ space_id: "x" }).success).toBe(false);
    expect(planChange.safeParse({ skipped_from: "booked" }).success).toBe(
      false,
    );
  });
});

describe("planBefore", () => {
  const id = "00000000-0000-4000-8000-000000000001";

  it("takes back what the database had", () => {
    const before = [
      { id, was: { start_time: "19:30:00", skipped_from: null, notes: null } },
    ];
    expect(planBefore.parse(before)).toEqual(before);
  });

  it("refuses an address a tap could run", () => {
    expect(
      planBefore.safeParse([{ id, was: { url: "javascript:alert(1)" } }])
        .success,
    ).toBe(false);
  });
});
