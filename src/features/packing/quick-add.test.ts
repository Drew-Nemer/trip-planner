import { describe, expect, it } from "vitest";
import { guessCategory } from "./categories";
import { KITS } from "./kits";
import { lastThing } from "./last-thing";
import { parseQuickAdd } from "./quick-add";
import { STARTERS } from "./starters";
import { PACKING_KINDS } from "./words";

describe("parseQuickAdd", () => {
  it.each([
    ["3 socks", "Socks", 3],
    ["2 pairs of socks", "Socks", 2],
    ["a pair of jeans", "Jeans", 1],
    ["socks x4", "Socks", 4],
    ["my two sweaters", "Sweaters", 2],
    ["two of my black dresses", "Black dresses", 2],
    ["a couple of books", "Books", 2],
    ["the black boots", "Black boots", 1],
    ["The North Face jacket", "The North Face jacket", 1],
    ["one piece swimsuit", "One piece swimsuit", 1],
    ["iPad", "iPad", 1],
  ])("reads %s", (typed, name, quantity) => {
    expect(parseQuickAdd(typed)).toEqual([{ name, quantity }]);
  });
});

describe("guessCategory", () => {
  it.each([
    ["Bag for wet things", "gear"],
    ["Zip bag for liquids", "gear"],
    ["Notebook", "gear"],
    ["Ice scraper", "gear"],
    ["Tissues", "toiletries"],
    ["Dress shoes", "shoes"],
    ["Powder blue scarf", "accessories"],
    ["Blush belt", "accessories"],
    ["Hair tie", "beauty"],
    ["Makeup bag", "beauty"],
  ])("files %s", (name, category) => {
    expect(guessCategory(name)).toBe(category);
  });
});

describe('"and" on a typed line', () => {
  it.each([
    ["socks and phone charger", ["Socks", "Phone charger"]],
    [
      "black dress, tights and ankle boots",
      ["Black dress", "Tights", "Ankle boots"],
    ],
    ["dress, tights, and boots", ["Dress", "Tights", "Boots"]],
    ["hat and gloves and a scarf", ["Hat", "Gloves", "Scarf"]],
    ["passport & wallet", ["Passport", "Wallet"]],
    ["black dress and black shoes", ["Black dress", "Black shoes"]],
    ["dress and black shoes", ["Dress", "Black shoes"]],
    ["phone and charger", ["Phone", "Charger"]],
    ["snowboard and helmet", ["Snowboard", "Helmet"]],
    ["black and white scarf and gloves", ["Black and white scarf", "Gloves"]],
    [
      "phone and laptop charger and socks",
      ["Phone and laptop charger", "Socks"],
    ],
    ["hat and a black and white scarf", ["Hat", "Black and white scarf"]],
    [
      "pink heels for dinner and the black boots",
      ["Pink heels for dinner", "Black boots"],
    ],
    [
      "swimsuit for the hot tub and flip flops",
      ["Swimsuit for the hot tub", "Flip flops"],
    ],
    ["snacks for the car and water", ["Snacks for the car", "Water"]],
    [
      "heels for dinner and boots for the snow",
      ["Heels for dinner", "Boots for the snow"],
    ],
    ["top and the leather skirt", ["Top", "Leather skirt"]],
    ["laptop and laptop charger", ["Laptop", "Laptop charger"]],
    [
      "makeup bag with foundation and lipstick",
      ["Makeup bag", "Foundation", "Lipstick"],
    ],
    ["dress with pockets and heels", ["Dress with pockets", "Heels"]],
  ])("reads %s as several", (typed, names) => {
    expect(parseQuickAdd(typed).map(({ name }) => name)).toEqual(names);
  });

  it.each([
    "Salt and pepper",
    "Black and white scarf",
    "Black & white dress",
    "Salt and pepper scarf",
    "Bra and panties set",
    "Phone and laptop charger",
    "Ski and snowboard boots",
    "Allergy and pain pills",
    "Long sleeve and short sleeve shirts",
    "Hand and body lotion",
    "Map and compass",
    "Bag for shoes and boots",
    "Hat and scarf for Dad",
    "Chocolate for Mom and Dad",
    "Socks and book of poems",
    "Peanut butter and jelly",
    "Snacks for the car and the plane",
    "Case for my glasses and my phone",
    "Book for the train and the plane",
    "Dress with black and white stripes",
  ])("leaves %s as one", (typed) => {
    expect(parseQuickAdd(typed)).toEqual([{ name: typed, quantity: 1 }]);
  });

  it("counts each of them", () => {
    expect(parseQuickAdd("3 socks and two shirts")).toEqual([
      { name: "Socks", quantity: 3 },
      { name: "Shirts", quantity: 2 },
    ]);
  });

  it("drops an and with nothing after it", () => {
    expect(parseQuickAdd("socks and ")).toEqual([
      { name: "Socks", quantity: 1 },
    ]);
  });

  it.each([
    ["socks and ph", "socks, ", "ph"],
    ["hat, socks and 2 pan", "hat, socks, 2 ", "pan"],
    ["black and wh", "", "black and wh"],
    ["snacks for Mom and D", "", "snacks for Mom and D"],
    ["heels for dinner and boots", "heels for dinner, ", "boots"],
    ["hat and black and wh", "hat, ", "black and wh"],
    ["socks and ", "socks, ", ""],
  ])("completes the last thing of %s", (line, before, typed) => {
    expect(lastThing(line)).toEqual({ before, typed });
  });
});

/** What was made of a line, as in "Socks ×3". */
const made = (line: string) =>
  parseQuickAdd(line).map(({ name, quantity }) =>
    quantity > 1 ? `${name} ×${quantity}` : name,
  );

describe("a line that was dictated without a pause", () => {
  it.each([
    [
      "three pairs of wool socks two sweaters my black boots and a hairdryer",
      ["Wool socks ×3", "Sweaters ×2", "Black boots", "Hairdryer"],
    ],
    [
      "I need to bring my black boots two sweaters and also a phone charger",
      ["Black boots", "Sweaters ×2", "Phone charger"],
    ],
    [
      "Okay so I want to pack my red dress the black heels and some tights",
      ["Red dress", "Black heels", "Tights"],
    ],
    [
      "Three pairs of socks. Two sweaters. My black boots.",
      ["Socks ×3", "Sweaters ×2", "Black boots"],
    ],
    [
      "3 pairs of wool socks 2 sweaters 1 black dress",
      ["Wool socks ×3", "Sweaters ×2", "Black dress"],
    ],
    [
      "toothbrush toothpaste shampoo hairbrush phone charger passport",
      [
        "Toothbrush",
        "Toothpaste",
        "Shampoo",
        "Hairbrush",
        "Phone charger",
        "Passport",
      ],
    ],
    [
      "ski jacket ski pants goggles gloves hat scarf",
      ["Ski jacket", "Ski pants", "Goggles", "Gloves", "Hat", "Scarf"],
    ],
    ["wool socks black boots", ["Wool socks", "Black boots"]],
    ["socks makeup bag", ["Socks", "Makeup bag"]],
    ["socks x2 shirts x3", ["Socks ×2", "Shirts ×3"]],
    ["my boots size 8 two hats", ["Boots size 8", "Hats ×2"]],
    ["book for the plane and some snacks", ["Book for the plane", "Snacks"]],
    ["don't forget my medication", ["Medication"]],
    ["my vitamins my iPad", ["Vitamins", "iPad"]],
    ["hat scarf", ["Hat", "Scarf"]],
    [
      "hair dryer curling iron phone charger",
      ["Hair dryer", "Curling iron", "Phone charger"],
    ],
    ["curling iron phone charger", ["Curling iron", "Phone charger"]],
    [
      "toothbrush toothpaste and shampoo",
      ["Toothbrush", "Toothpaste", "Shampoo"],
    ],
    ["shampoo conditioner", ["Shampoo", "Conditioner"]],
    ["warm hat gloves scarf", ["Warm hat", "Gloves", "Scarf"]],
    [
      "makeup bag with foundation mascara and lipstick",
      ["Makeup bag", "Foundation", "Mascara", "Lipstick"],
    ],
    ["Sam needs his ski gloves", ["Sam's ski gloves"]],
    ["she needs her black boots", ["Black boots"]],
  ])("hears %s", (line, things) => {
    expect(made(line)).toEqual(things);
  });

  it.each([
    "Ski boot bag",
    "Sunglasses hard case",
    "Jeans jacket",
    "iPhone 15 charger",
    "Tylenol 200 mg",
    "Wine 2 bottles",
    "Dr. Martens",
    "Pack of gum",
    "Plus size jeans",
    "Camera backpack",
    "Hair dryer brush",
    "Snow boot bag",
    "Sweater dress",
    "Laptop charger case",
    "Get well card",
    "Gifts for my mom and my dad",
    "A red and a blue sweater",
  ])("leaves %s as one", (line) => {
    expect(parseQuickAdd(line)).toHaveLength(1);
  });

  it.each([
    // Something nobody planned for doesn't glue the others together.
    [
      "toothbrush toothpaste deodorant face wash razor tampons and q tips",
      [
        "Toothbrush",
        "Toothpaste",
        "Deodorant",
        "Face wash",
        "Razor",
        "Tampons",
        "Q tips",
      ],
    ],
    [
      "tights nylons leggings hoobastank",
      ["Tights", "Nylons", "Leggings", "Hoobastank"],
    ],
    [
      "foundation concealer mascara and a paper crown",
      ["Foundation", "Concealer", "Mascara", "Paper crown"],
    ],
    [
      "wine opener lighter blanket for the bus dog food iPad charger",
      [
        "Wine opener",
        "Lighter",
        "Blanket for the bus",
        "Dog food",
        "iPad charger",
      ],
    ],
    [
      "electric toothbrush toothpaste floss lip balm",
      ["Electric toothbrush", "Toothpaste", "Floss", "Lip balm"],
    ],
    // What a thing is for ends where the next thing starts.
    [
      "bathing suit for the hot tub flip flops",
      ["Bathing suit for the hot tub", "Flip flops"],
    ],
    ["snacks for the bus gum", ["Snacks for the bus", "Gum"]],
    [
      "dress with a full skirt black boots",
      ["Dress with a full skirt", "Black boots"],
    ],
    ["sweater with a hood socks", ["Sweater with a hood", "Socks"]],
    ["strapless bra for the dress", ["Strapless bra for the dress"]],
    ["gift for my best friend Sam", ["Gift for my best friend Sam"]],
    [
      "black boots size 8 hat gloves scarf",
      ["Black boots size 8", "Hat", "Gloves", "Scarf"],
    ],
    // How many pairs there are says nothing about where the thing ends.
    ["four pairs of thick socks", ["Thick socks ×4"]],
    ["three pairs of thick wool socks", ["Thick wool socks ×3"]],
    ["a few pairs of cozy socks", ["Cozy socks"]],
    ["three pairs of no show socks", ["No show socks ×3"]],
    [
      "two pairs of ankle socks and a pair of knee high socks",
      ["Ankle socks ×2", "Knee high socks"],
    ],
    ["one pair of thin gloves and a warm hat", ["Thin gloves", "Warm hat"]],
    [
      "two pairs of thick socks jeans black boots",
      ["Thick socks ×2", "Jeans", "Black boots"],
    ],
    [
      "a pair of Zara jeans thick socks for the tour",
      ["Zara jeans", "Thick socks for the tour"],
    ],
    ["a couple of cozy blankets", ["Cozy blankets ×2"]],
    ["a pair of pliers jeans", ["Pliers", "Jeans"]],
    // Somebody thinking out loud.
    ["cover up oh and hand warmers", ["Cover up", "Hand warmers"]],
    ["bras and pajamas that's it", ["Bras", "Pajamas"]],
    ["no wait the brown boots", ["Brown boots"]],
    ["actually, my brown boots", ["Brown boots"]],
    ["Okay, so, boots, and, um, a scarf", ["Boots", "Scarf"]],
    ["i mean the brown boots and a scarf", ["Brown boots", "Scarf"]],
    [
      "nail polish remover nail file and tweezers",
      ["Nail polish remover", "Nail file", "Tweezers"],
    ],
    ["like two scarves", ["Scarves ×2"]],
    ["throw in the curling iron", ["Curling iron"]],
    ["throw blanket", ["Throw blanket"]],
    ["six pack of beer", ["Six pack of beer"]],
  ])("parts what is known and keeps what isn't: %s", (line, things) => {
    expect(made(line)).toEqual(things);
  });

  it.each([
    ["two bras a nude one and a black one", ["Nude bra", "Black bra"]],
    ["two bras, a nude one and a black one", ["Nude bra", "Black bra"]],
    ["two bras one nude and one black", ["Nude bra", "Black bra"]],
    [
      "three sweaters a gray one a light blue one and a red one and boots",
      ["Gray sweater", "Light blue sweater", "Red sweater", "Boots"],
    ],
    [
      "my hat two jeans a blue one and a black one",
      ["Hat", "Blue jeans", "Black jeans"],
    ],
    // One of them is not told, and none may be lost.
    [
      "three bras, a red one and a black one",
      ["Bras ×3", "Red one and a black one"],
    ],
    ["two bras one scarf and one belt", ["Bras ×2", "Scarf", "Belt"]],
    ["two bras and a red dress", ["Bras ×2", "Red dress"]],
  ])("makes one of each that is described: %s", (line, things) => {
    expect(made(line)).toEqual(things);
  });

  it("leaves every name the app offers as it is", () => {
    const names = [
      ...PACKING_KINDS.flatMap(({ offer }) => offer),
      ...KITS.flatMap(({ rules }) => rules.map(({ name }) => name)),
      ...STARTERS.flatMap(({ items }) => items.map(({ name }) => name)),
    ];
    expect(names.flatMap((name) => made(name))).toEqual(names);
  });

  it("keeps the number of what holds the rest", () => {
    expect(made("2 makeup bags with foundation and lipstick")).toEqual([
      "Makeup bags ×2",
      "Foundation",
      "Lipstick",
    ]);
  });

  it("reads its own names back the same", () => {
    const once = made("I need two dresses my boots and some hand cream");
    expect(made(once.join(", "))).toEqual(once);
  });

  it("completes the last of several that were described", () => {
    expect(lastThing("two bras a nude one and a black one")).toEqual({
      before: "nude bra, ",
      typed: "black bra",
    });
    expect(lastThing("boots, ").typed).toBe("");
  });

  it("completes only the last thing", () => {
    expect(lastThing("two sweaters my black boots 3 sho")).toEqual({
      before: "two sweaters, my black boots, 3 ",
      typed: "sho",
    });
  });
});
