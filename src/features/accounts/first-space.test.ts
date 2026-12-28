import { describe, expect, it } from "vitest";
import { firstName, spaceIdFor } from "./first-space";

describe("firstName", () => {
  it.each([
    [{ full_name: "Priya Example" }, "Priya"],
    [{ name: "  Priya   Example " }, "Priya"],
    [{ given_name: "Mary Ann", full_name: "Mary Ann Example" }, "Mary Ann"],
    [{ full_name: "Priya" }, "Priya"],
    [{ full_name: "", name: "Lee Example" }, "Lee"],
  ])("reads %j as %s", (profile, name) => {
    expect(firstName(profile)).toBe(name);
  });

  it.each([
    [undefined],
    [null],
    ["Priya"],
    [{}],
    [{ full_name: "   " }],
    [{ full_name: 7, email: "priya@example.com" }],
  ])("finds no name in %j", (profile) => {
    expect(firstName(profile)).toBeNull();
  });

  it("keeps a name within what a person's name can hold", () => {
    expect(firstName({ full_name: "a".repeat(90) })).toHaveLength(40);
  });
});

describe("spaceIdFor", () => {
  const maya = "11111111-1111-4111-8111-111111111111";
  const priya = "22222222-2222-4222-8222-222222222222";

  it("is the same each time, so two tabs make one household", () => {
    expect(spaceIdFor(maya, 0)).toBe(spaceIdFor(maya, 0));
  });

  it("differs from person to person and from turn to turn", () => {
    const ids = [
      spaceIdFor(maya, 0),
      spaceIdFor(maya, 1),
      spaceIdFor(priya, 0),
    ];
    expect(new Set(ids).size).toBe(3);
  });

  it("is an id the database and the app accept", () => {
    expect(spaceIdFor(maya, 0)).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});
