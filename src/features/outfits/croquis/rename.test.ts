import { describe, expect, it } from "vitest";
import { type CroquisSlot, lookFor } from "./croquis";
import {
  change,
  changesBetween,
  detailsFor,
  lookWith,
  PALETTE,
} from "./details";
import { colorName, renamed } from "./rename";

const hex = (name: string) =>
  PALETTE.find((color) => color.name === name)?.hex ?? "";

/** Makes the changes one after another, as a person tapping would. */
function after(
  name: string,
  slot: CroquisSlot,
  ...taps: [key: string, value: string][]
): string {
  let called = name;
  let look = lookFor(name, slot);
  for (const [key, value] of taps) {
    if (!look) throw new Error(`${called} is not drawn`);
    const next = change(look, key, value);
    called = renamed(called, slot, look, next, key);
    const read = lookFor(called, slot);
    look = read && lookWith(called, slot, changesBetween(read, next));
  }
  return called;
}

describe("a piece's name follows its look", () => {
  it.each<[string, CroquisSlot, [string, string][], string]>([
    // Swimwear, sleepwear and sets
    ["Red bikini", "dress", [["neck", "halter"]], "Red halter bikini"],
    ["Red bikini", "dress", [["kind", "swimsuit"]], "Red swimsuit"],
    [
      "Pink silk pajamas",
      "dress",
      [["material", "satin"]],
      "Pink silk pajamas",
    ],
    ["Pink pajamas", "dress", [["color", hex("Navy")]], "Navy pajamas"],
    ["Black dress", "dress", [["kind", "set"]], "Black set"],
    // Colour
    [
      "Black turtleneck",
      "top",
      [["color", hex("Burgundy")]],
      "Burgundy turtleneck",
    ],
    ["Turtleneck", "top", [["color", hex("Burgundy")]], "Burgundy turtleneck"],
    ["black turtleneck", "top", [["color", hex("Red")]], "red turtleneck"],
    ["Black Turtleneck", "top", [["color", hex("Red")]], "Red Turtleneck"],
    [
      "Mom's black turtleneck",
      "top",
      [["color", hex("Red")]],
      "Mom's red turtleneck",
    ],
    ["Rose's sweater", "top", [["color", hex("Navy")]], "Rose's navy sweater"],
    [
      "Old Navy white tee",
      "top",
      [["color", hex("Pink")]],
      "Old Navy pink tee",
    ],
    ["Levi's", "bottom", [["color", hex("Black")]], "Black Levi's"],
    [
      "Black and white striped tee",
      "top",
      [["color", hex("Red")]],
      "Red striped tee",
    ],
    ["Leopard heels", "shoes", [["color", hex("Pink")]], "Pink leopard heels"],
    ["Dark wash jeans", "bottom", [["color", hex("Black")]], "Black jeans"],
    // Neckline
    ["Black turtleneck", "top", [["neck", "v"]], "Black V-neck"],
    [
      "Black turtleneck",
      "top",
      [
        ["neck", "v"],
        ["color", hex("Red")],
      ],
      "Red V-neck",
    ],
    ["Black turtleneck", "top", [["neck", "halter"]], "Black halter sweater"],
    ["White V-neck tee", "top", [["neck", "crew"]], "White crewneck tee"],
    ["White tee", "top", [["neck", "v"]], "White V-neck tee"],
    // Cloth and pattern
    [
      "Cream cable knit sweater",
      "top",
      [["material", "satin"]],
      "Cream satin top",
    ],
    [
      "Black turtleneck",
      "top",
      [["print", "animal"]],
      "Black leopard print turtleneck",
    ],
    ["Leopard print bodysuit", "top", [["print", "none"]], "Bodysuit"],
    [
      "Navy striped sweater",
      "top",
      [["print", "fairisle"]],
      "Navy Fair Isle sweater",
    ],
    ["Navy Fair Isle sweater", "top", [["print", "none"]], "Navy sweater"],
    [
      "Grey wool scarf",
      "accessory",
      [["material", "satin"]],
      "Grey satin scarf",
    ],
    // Bottoms
    [
      "Plaid pleated mini skirt",
      "bottom",
      [["length", "maxi"]],
      "Plaid pleated maxi skirt",
    ],
    [
      "Plaid pleated mini skirt",
      "bottom",
      [["shape", "pencil"]],
      "Plaid pencil mini skirt",
    ],
    ["Plaid pleated mini skirt", "bottom", [["kind", "pants"]], "Plaid pants"],
    [
      "Black leather skinny pants",
      "bottom",
      [["leg", "wide"]],
      "Black leather wide-leg pants",
    ],
    [
      "Black leather skinny pants",
      "bottom",
      [["length", "short"]],
      "Black leather skinny shorts",
    ],
    ["Blue jeans", "bottom", [["length", "short"]], "Blue denim shorts"],
    ["Blue jeans", "bottom", [["material", "leather"]], "Blue leather pants"],
    ["Levi's", "bottom", [["kind", "skirt"]], "Levi's skirt"],
    // Dresses, layers, shoes and bags
    [
      "Red velvet maxi dress",
      "dress",
      [["length", "mini"]],
      "Red velvet mini dress",
    ],
    [
      "Red velvet maxi dress",
      "dress",
      [["kind", "jumpsuit"]],
      "Red velvet jumpsuit",
    ],
    [
      "Camel double-breasted wool coat",
      "layer",
      [["style", "blazer"]],
      "Camel double-breasted wool blazer",
    ],
    ["White puffer jacket", "layer", [["sleeves", "no"]], "White puffer vest"],
    [
      "Brown cowboy boots",
      "shoes",
      [["style", "chelsea"]],
      "Brown Chelsea boots",
    ],
    ["Red heels", "shoes", [["style", "flats"]], "Red flats"],
    ["Black crossbody bag", "bag", [["style", "tote"]], "Black tote"],
    // Several of them stay several
    ["White sweaters", "top", [["color", hex("Navy")]], "Navy sweaters"],
    ["Hoodies", "layer", [["color", hex("Navy")]], "Navy hoodies"],
    [
      "Two black dresses",
      "dress",
      [["kind", "jumpsuit"]],
      "Two black jumpsuits",
    ],
    ["White sweaters", "top", [["material", "satin"]], "White satin tops"],
    ["Black turtlenecks", "top", [["neck", "v"]], "Black V-necks"],
    ["White tank tops", "top", [["sleeve", "long"]], "White long-sleeve tops"],
    ["Blue scarves", "accessory", [["color", hex("Red")]], "Red scarves"],
    ["White undershirt", "under", [["color", hex("Red")]], "Red undershirt"],
    ["Black sports bra", "top", [["color", hex("Red")]], "Red sports bra"],
    // Nothing that describes it
    ["Lucky one", "top", [["color", hex("Red")]], "Lucky one"],
  ])("%s (%s) %j is now %s", (name, slot, taps, now) => {
    expect(after(name, slot, ...taps)).toBe(now);
  });

  it("leaves out sleeves that only followed from the neckline", () => {
    expect(
      after("Black long-sleeve scoop neck top", "top", ["neck", "halter"]),
    ).toBe("Black halter top");
  });

  it("calls any color by its nearest name", () => {
    expect(colorName("#6a2030")).toBe("burgundy");
    expect(colorName("#000000")).toBe("black");
  });

  it("always leads back to the same drawing, whatever is changed", () => {
    const pieces: [string, CroquisSlot][] = [
      ["Black turtleneck", "top"],
      ["Pink corset top", "top"],
      ["White button-down shirt", "top"],
      ["Grey hoodie", "layer"],
      ["Levi's", "bottom"],
      ["Black leggings", "bottom"],
      ["Plaid pleated mini skirt", "bottom"],
      ["Red bandage dress", "dress"],
      ["Navy halter jumpsuit", "dress"],
      ["Pink silk pajamas", "dress"],
      ["Grey knit set", "dress"],
      ["Navy swimsuit", "dress"],
      ["Red halter bikini", "dress"],
      ["Black bikini top", "top"],
      ["Black high-waist bikini bottoms", "bottom"],
      ["Camel double-breasted wool coat", "layer"],
      ["White puffer vest", "layer"],
      ["Docs", "shoes"],
      ["Brown cowboy boots", "shoes"],
      ["Leopard clutch", "bag"],
      ["Grey wool scarf", "accessory"],
      ["Cream pom-pom beanie", "accessory"],
      ["Black hat", "accessory"],
    ];
    const plain = (look: ReturnType<typeof lookFor>) =>
      look && detailsFor(look).map(({ key, value }) => `${key}=${value}`);
    for (const [name, slot] of pieces) {
      const look = lookFor(name, slot);
      if (!look) throw new Error(`${name} is not drawn`);
      for (const { key, choices } of detailsFor(look))
        for (const { value } of choices) {
          const next = change(look, key, value);
          const called = renamed(name, slot, look, next, key);
          const read = lookFor(called, slot);
          const label = `${name}, ${key} ${value}: ${called}`;
          expect(called, label).toMatch(/^\S+( \S+)*$/);
          expect(read, label).not.toBeNull();
          if (read && look.colorKnown)
            expect(
              plain(lookWith(called, slot, changesBetween(read, next))),
              label,
            ).toEqual(plain(next));
        }
    }
  });
});
