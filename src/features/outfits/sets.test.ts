import { describe, expect, it } from "vitest";
import { slotByName } from "./garments";
import { apart, piecesSaid, typedPieces } from "./sets";

describe("apart", () => {
  it.each([
    ["Navy suit", ["Navy suit jacket", "Navy suit trousers"]],
    [
      "Navy pinstripe suit",
      ["Navy pinstripe suit jacket", "Navy pinstripe suit trousers"],
    ],
    [
      "Grey three-piece suit",
      ["Grey suit jacket", "Grey waistcoat", "Grey suit trousers"],
    ],
    ["White pantsuit", ["White suit jacket", "White suit trousers"]],
    ["Pink skirt suit", ["Pink suit jacket", "Pink suit skirt"]],
    ["Tuxedo", ["Tuxedo jacket", "Tuxedo trousers"]],
    ["Green tracksuit", ["Green track jacket", "Green track pants"]],
    ["Grey sweatsuit", ["Grey sweatshirt", "Grey sweatpants"]],
    ["Cream knit skirt set", ["Cream knit top", "Cream knit skirt"]],
    ["Beige linen trouser set", ["Beige linen top", "Beige linen trousers"]],
    ["Grey lounge set", ["Grey lounge top", "Grey lounge pants"]],
    [
      "Pink satin pajama set",
      ["Pink satin pajama top", "Pink satin pajama pants"],
    ],
    ["Short pajama set", ["Pajama top", "Pajama shorts"]],
    ["Black lace lingerie set", ["Black lace bra", "Black lace briefs"]],
    ["Black workout set", ["Black sports bra", "Black leggings"]],
    ["Blue matching set", ["Blue matching top", "Blue matching pants"]],
  ])("%s is worn in pieces", (name, pieces) => {
    expect(apart(name)).toEqual(pieces);
    for (const piece of pieces) expect(slotByName(piece), piece).not.toBeNull();
  });

  it.each([
    "Red swimsuit",
    "Bathing suit",
    "Black jumpsuit",
    "Snowsuit",
    "Ski suit",
    "Wetsuit",
    "White bodysuit",
    "Navy suit jacket",
    "Suit trousers",
    "Suitcase",
    "Suit bag",
    "Tuxedo shirt",
    "Pajamas",
    "Red bikini",
    "Makeup set",
    "Black dress",
  ])("%s stays one thing", (name) => {
    expect(apart(name)).toEqual([name]);
  });
});

describe("typedPieces", () => {
  it.each([
    ["I want the black velvet dress", ["Black velvet dress"]],
    ["can I bring the green boots", ["Green boots"]],
    ["let's add black jeans", ["Black jeans"]],
    ["add black jeans and a red scarf", ["Black jeans", "Red scarf"]],
    ["swap the jeans for black pants", ["Black pants"]],
    ["change the boots to red heels", ["Red heels"]],
    ["change into red heels", ["Red heels"]],
    ["switch to the uggs", ["Uggs"]],
    ["I'm wearing the uggs instead of the boots", ["Uggs"]],
    ["wear the red heels instead", ["Red heels"]],
    ["I want my blue sweater in there too", ["Blue sweater"]],
    ["add a hat to it", ["Hat"]],
    ["put a belt on it", ["Belt"]],
    ["throw the red scarf in there", ["Red scarf"]],
    ["throw blanket", ["Throw blanket"]],
    ["let me get the red dress", ["Red dress"]],
    ["let's do the red dress", ["Red dress"]],
    ["could I have a red scarf", ["Red scarf"]],
    ["can we do the red dress and boots", ["Red dress", "Boots"]],
    ["try the red dress", ["Red dress"]],
    ["try on the red dress", ["Red dress"]],
    ["a scarf to put on it", ["Scarf"]],
    ["sweater with a fox on it", ["Sweater with a fox"]],
    ["change of clothes", ["Change of clothes"]],
    ["off the shoulder top", ["Off the shoulder top"]],
    ["black off the shoulder dress", ["Black off the shoulder dress"]],
    [
      "over the knee boots and a fit and flare dress",
      ["Over the knee boots", "Fit and flare dress"],
    ],
  ])("“%s” is %j", (said, pieces) => {
    expect(typedPieces(said, [])).toEqual(pieces);
  });

  it("reads several pieces in one line, and a suit as its own", () => {
    expect(typedPieces("navy suit, white tee; 2 black tights", [])).toEqual([
      "Navy suit jacket",
      "Navy suit trousers",
      "White tee",
      "Black tights",
    ]);
  });

  it("leaves what is in the closet as it is called there", () => {
    expect(typedPieces("navy suit", [{ name: "Navy Suit" }])).toEqual([
      "Navy suit",
    ]);
  });

  it.each([
    [
      "my black velvet dress with black heels and my long camel coat",
      ["Black velvet dress", "Black heels", "Long camel coat"],
    ],
    [
      "jeans with a white turtleneck and brown boots",
      ["Jeans", "White turtleneck", "Brown boots"],
    ],
    ["black jumpsuit paired with gold hoops", ["Black jumpsuit", "Gold hoops"]],
    ["turtleneck under my red cardigan", ["Turtleneck", "Red cardigan"]],
    [
      "for dinner I'm wearing the red dress with my silver heels",
      ["Red dress", "Silver heels"],
    ],
    [
      "cream sweater over a plaid skirt with knee high boots",
      ["Cream sweater", "Plaid skirt", "Knee high boots"],
    ],
    [
      "sweater dress with thigh high boots",
      ["Sweater dress", "Thigh high boots"],
    ],
    ["the green dress and then the boots", ["Green dress", "Boots"]],
    [
      "black leggings plus an oversized hoodie",
      ["Black leggings", "Oversized hoodie"],
    ],
    ["jeans tucked into brown boots", ["Jeans", "Brown boots"]],
    ["jeans with a black belt", ["Jeans", "Black belt"]],
    ["black dress with red lipstick", ["Black dress", "Red lipstick"]],
    [
      "navy suit with a white shirt",
      ["Navy suit jacket", "Navy suit trousers", "White shirt"],
    ],
  ])("hears every piece worn together in %s", (said, pieces) => {
    expect(typedPieces(said, [])).toEqual(pieces);
  });

  it.each([
    "Dress with a belt",
    "Dress with long sleeves",
    "Dress with a full skirt",
    "Sweater with stripes",
    "Sweater with a turtleneck",
    "Jeans with holes",
    "Boots with fur",
    "Boots with heels",
    "Coat with a hood",
    "Jacket with fur collar",
    "Shirt with a tie front",
    "Over the knee boots",
    "Under Armour leggings",
    "Plus size dress",
    "Dress with my hair up",
  ])("keeps %s one piece", (name) => {
    expect(typedPieces(name, [])).toEqual([name]);
  });

  it("keeps the number with its own piece", () => {
    expect(
      piecesSaid("boots with two pairs of wool socks", () => false),
    ).toEqual([
      { name: "Boots", quantity: 1 },
      { name: "Wool socks", quantity: 2 },
    ]);
  });

  it("leaves a suit whole when several of them are in the closet", () => {
    expect(typedPieces("a navy suit", [{ name: "Navy suits" }])).toEqual([
      "Navy suit",
    ]);
  });

  it("leaves a name with its details when it is in the closet", () => {
    const closet = [{ name: "Black dress with tights" }];
    expect(typedPieces("black dress with tights", closet)).toEqual([
      "Black dress with tights",
    ]);
  });

  it("is nothing when nothing was typed", () => {
    expect(typedPieces(" , ", [])).toEqual([]);
  });
});
