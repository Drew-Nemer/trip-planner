import { describe, expect, it } from "vitest";
import { slotTyped } from "./garments";
import { typedPieces } from "./sets";
import { takenOffBy, takesPlaceOf } from "./together";

const piece = (name: string) => ({ name, slot: slotTyped(name, "top") });
const both = (a: string, b: string) => [
  takesPlaceOf(piece(a), piece(b)),
  takesPlaceOf(piece(b), piece(a)),
];

describe("takesPlaceOf", () => {
  it.each([
    ["White tee", "Black turtleneck"],
    ["White shirt", "Silk blouse"],
    ["White shirt", "Black turtleneck"],
    ["Jeans", "Black skirt"],
    ["Navy blazer", "Black blazer"],
    ["Navy blazer", "Denim jacket"],
    ["Wool coat", "Puffer jacket"],
    ["Beanie", "Fur hat"],
    ["Beanie", "Earmuffs"],
    ["Ski goggles", "Sunglasses"],
    ["Navy necktie", "Black bow tie"],
    ["Leather gloves", "Opera gloves"],
    ["Snow boots", "Ski boots"],
  ])("%s and %s are worn one at a time", (a, b) => {
    expect(both(a, b)).toEqual([true, true]);
  });

  it.each([
    ["White oxford shirt", "Navy sweater vest"],
    ["Blue button-down shirt", "Grey v-neck sweater"],
    ["Navy waistcoat", "Navy suit jacket"],
    ["Black tuxedo vest", "Tuxedo jacket"],
    ["Navy blazer", "Camel wool coat"],
    ["Cream cardigan", "Puffer jacket"],
    ["Grey hoodie", "Denim jacket"],
    ["Black sports bra", "White tank top"],
    ["Beanie", "Wool scarf"],
    ["Ski helmet", "Ski goggles"],
    ["Gold necklace", "Pearl necklace"],
    ["Gold ring", "Silver ring"],
    ["Gold bracelet", "Watch"],
    ["Black bra", "Black tights"],
    ["Jeans", "White tee"],
  ])("%s and %s go together", (a, b) => {
    expect(both(a, b)).toEqual([false, false]);
  });
});

describe("takenOffBy", () => {
  const typed = (text: string, wearing: string[]) =>
    takenOffBy(typedPieces(text, []).map(piece), wearing.map(piece)).map(
      ({ name }) => name,
    );

  it.each([
    ["purple pant suit, silver heels", ["Black slip dress", "Black boots"]],
    ["pink skirt suit", ["Black slip dress"]],
    ["pajama set", ["Black slip dress"]],
    ["white tee, jeans", ["Black slip dress"]],
  ])("%s goes on in place of a dress", (text, wearing) => {
    expect(typed(text, wearing)).toEqual(wearing);
  });

  it.each([
    ["denim jacket, black leggings", ["Black slip dress"]],
    ["jeans", ["Black slip dress"]],
    ["white tee", ["Black slip dress"]],
    ["silver heels", ["Black slip dress"]],
    ["navy suit", ["Gold necklace", "White shirt"]],
  ])("%s leaves the rest on", (text, wearing) => {
    expect(typed(text, wearing)).toEqual([]);
  });
});
