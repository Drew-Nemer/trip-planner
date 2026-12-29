import { describe, expect, it } from "vitest";
import type { Slot } from "../garments";
import { arrange, shelve } from "./arrange";

const pieces = (...slots: Slot[]) =>
  slots.map((slot, at) => ({ id: `${slot}-${at}`, slot }));
const slots = (rows: { slot: Slot }[][]) =>
  rows.map((row) => row.map(({ slot }) => slot));

describe("the closet beside her", () => {
  it("hangs what is long above what is short, and stands the rest below", () => {
    expect(
      slots(arrange(pieces("top", "shoes", "layer", "bottom", "dress", "bag"))),
    ).toEqual([
      ["layer", "dress"],
      ["top", "bottom"],
      ["shoes", "bag"],
    ]);
  });

  it("uses both rods when only one kind is shown", () => {
    expect(
      arrange(pieces("top", "top", "top", "top", "top")).map((r) => r.length),
    ).toEqual([3, 2, 0]);
    expect(arrange(pieces("top", "top")).map((r) => r.length)).toEqual([
      2, 0, 0,
    ]);
  });

  it("puts many shoes on every shelf", () => {
    const shoes = arrange(pieces(...Array<Slot>(8).fill("shoes")));
    expect(shoes.map((row) => row.length)).toEqual([3, 3, 2]);
  });

  it("shares a full rod's tops with the other one", () => {
    const many = pieces(
      "layer",
      "dress",
      ...Array<Slot>(9).fill("top"),
      "bottom",
    );
    const [upper, lower] = slots(arrange(many));
    expect(upper).toHaveLength(6);
    expect(lower).toHaveLength(6);
    expect(lower).toContain("bottom");
  });

  it("puts small things on a rail behind the shoes when the shelf is full", () => {
    const few = pieces("shoes", "accessory");
    expect(shelve(few)).toEqual([few]);
    const many = pieces(
      "accessory",
      "shoes",
      ...Array<Slot>(6).fill("accessory"),
      "bag",
    );
    expect(shelve(many).map((row) => row.length)).toEqual([7, 2]);
    const shoes = pieces(...Array<Slot>(9).fill("shoes"));
    expect(shelve(shoes)).toEqual([shoes]);
  });

  it("leaves nothing out", () => {
    const all = pieces("under", "beauty", "extra", "accessory", "top");
    expect(arrange(all).flat()).toHaveLength(all.length);
  });
});
