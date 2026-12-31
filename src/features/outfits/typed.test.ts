import { describe, expect, it } from "vitest";
import { slotFor } from "./garments";
import { filedAs, newPiece, packedAs } from "./typed";

describe("filedAs", () => {
  it.each([
    ["Purple hat", "top", { category: "accessories", slot: null }],
    ["Silver heels", "top", { category: "shoes", slot: null }],
    // Its name says nothing, so the part it was typed under does.
    ["The blue one", "bottom", { category: "clothing", slot: "bottom" }],
    ["The blue one", "bag", { category: "accessories", slot: "bag" }],
  ] as const)("%s typed under %s", (name, under, filed) => {
    expect(filedAs(name, under)).toEqual(filed);
  });
});

describe("packedAs", () => {
  const hat = (person_id: string | null) => ({ name: "Purple hat", person_id });

  it("takes her own before a shared one, however it was typed", () => {
    const [shared, hers] = [hat(null), hat("ann")];
    expect(packedAs("purple HAT", [shared, hers], "ann")).toBe(hers);
    expect(packedAs("Purple hat", [shared], "ann")).toBe(shared);
  });

  it("knows one by several of them, and several by one", () => {
    const [hoodies, dress] = ["Hoodies", "Black dress"].map((name) => ({
      name,
      person_id: "ann",
    }));
    const list = [hoodies, dress];
    expect(packedAs("Hoodie", list, "ann")).toBe(hoodies);
    expect(packedAs("black dresses", list, "ann")).toBe(dress);
    expect(packedAs("Black hoodie", list, "ann")).toBeUndefined();
    // Both are there: the one that was typed.
    const one = { name: "Hoodie", person_id: "ann" };
    expect(packedAs("hoodie", [hoodies, one], "ann")).toBe(one);
    expect(packedAs("hoodies", [one, hoodies], "ann")).toBe(hoodies);
  });

  it.each([
    ["My teddy", "Teddy"],
    ["The fluffy one", "Fluffy"],
    ["Nana’s favorite", "Nana's favorite"],
  ])("finds “%s”, a name of her own, by “%s”", (name, typed) => {
    const hers = { name, person_id: "ann" };
    expect(packedAs(typed, [hers], "ann")).toBe(hers);
  });

  it("leaves somebody else's alone", () => {
    expect(packedAs("Purple hat", [hat("dee")], "ann")).toBeUndefined();
    expect(packedAs("Purple hat", [hat("dee")], null)).toBeUndefined();
  });
});

describe("newPiece", () => {
  it("stands where the saved one will, each with an id of its own", () => {
    const [one, other] = [1, 2].map(() =>
      newPiece("The blue one", "bag", "ann"),
    );
    expect(slotFor(one)).toBe("bag");
    expect(one).toMatchObject({ person_id: "ann", packed: false, look: null });
    expect(one.id).not.toBe(other.id);
  });
});
