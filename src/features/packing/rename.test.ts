import { describe, expect, it, vi } from "vitest";
import { lookWith, summaryOf } from "@/features/outfits/croquis/details";
import { slotFor } from "@/features/outfits/garments";
import type { PackingItem } from "@/lib/database.types";
import { guessCategory } from "./categories";
import { whatItIs } from "./details";
import { headingOf } from "./headings";
import { renamed } from "./rename";
import { objectNamed } from "./room/objects";
import { pileOf } from "./room/piles";

vi.mock("server-only", () => ({}));

type Called = Pick<PackingItem, "name" | "category" | "slot" | "look">;

const calledNow = (item: Called, name: string): Called => ({
  ...item,
  ...renamed(item, name),
});

const thing = (name: string, over: Partial<Called> = {}): Called => ({
  name,
  category: guessCategory(name),
  slot: null,
  look: null,
  ...over,
});

/** Everything the app works out about a thing, her name for it aside. */
const seen = (item: Called) => {
  const part = slotFor(item);
  const look = lookWith(item.name, part, item.look);
  return {
    part,
    heading: headingOf(whatItIs(item), item.category).label,
    pile: pileOf(item as PackingItem),
    look: look && `${look.draw}: ${summaryOf(look)}, ${look.color}`,
    picture: objectNamed(whatItIs(item)),
  };
};

describe("a name of her own", () => {
  it.each([
    ["White faux fur coat", "The fluffy one"],
    ["White faux fur coat", "My teddy"],
    ["White faux fur coat", "Ski one"],
    ["Green parka", "Big puffy"],
    ["Black turtleneck", "The good one"],
    ["Black jeans", "Fashion Nova"],
    ["Pleated plaid skirt", "School girl"],
    ["Velvet dress", "New Year’s one"],
    ["Red sequin mini dress", "Midnight"],
    ["Black tights", "Sheer ones"],
    ["Wool socks", "Fuzzy ones"],
    ["Black lace bra", "Date night"],
    ["Snow boots", "Big boys"],
    ["Black heels", "Mom’s party shoes"],
    ["Gold heels", "The painful ones"],
    ["Black bikini", "Hot tub"],
    ["Gold hoops", "Mom’s"],
    ["Pajamas", "Comfy ones"],
    ["Phone charger", "The brick"],
    ["Shampoo", "Purple stuff"],
    ["Hair dryer", "Pinky"],
    ["Passport", "Mine"],
  ])("changes nothing but the name: %s, now %s", (was, name) => {
    const before = thing(was);
    const now = calledNow(before, name);
    expect(now.name).toBe(name);
    expect(seen(now)).toEqual(seen(before));
    // And after another one.
    const again = calledNow(now, "That one");
    expect(seen(again)).toEqual(seen(before));
  });

  it("keeps what was changed by hand", () => {
    const before = thing("White coat", {
      look: { color: "#b8322c" },
    });
    const now = calledNow(before, "The good one");
    expect(seen(now)).toEqual(seen(before));
  });

  it("keeps where she said it is worn", () => {
    const before = thing("Blanket scarf", { slot: "layer" });
    expect(calledNow(before, "Big scarf").slot).toBe("layer");
    expect(calledNow(before, "Cozy").slot).toBe("layer");
  });

  it("is black once she calls it the black one", () => {
    const now = calledNow(thing("White coat"), "The black one");
    expect(seen(now)).toEqual(seen(thing("Black coat")));
  });
});

describe("a name that says what a thing is", () => {
  it.each([
    ["White coat", "Black coat"],
    ["White coat", "Black dress"],
    ["Black dress", "Snow boots"],
    ["Sweater", "Phone charger"],
    ["Phone charger", "Hair dryer"],
  ])("is read anew: %s, now %s", (was, name) => {
    const now = calledNow(thing(was), name);
    expect(now).toEqual(thing(name));
  });

  it("is read anew after a name of her own as well", () => {
    const own = calledNow(thing("White faux fur coat"), "The fluffy one");
    expect(calledNow(own, "Red dress")).toEqual(thing("Red dress"));
  });

  it("keeps what it leaves out", () => {
    const now = calledNow(thing("Black skinny jeans"), "Fashion Nova jeans");
    expect(seen(now)).toEqual(seen(thing("Black skinny jeans")));
  });

  it("leaves a kind that was picked by hand", () => {
    const before = thing("Flashlight", { category: "documents" });
    expect(calledNow(before, "Phone charger").category).toBe("documents");
  });

  it("is back to nothing kept with the old name typed again", () => {
    const before = thing("White faux fur coat");
    const own = calledNow(before, "The fluffy one");
    expect(calledNow(own, "White faux fur coat")).toEqual(before);
  });
});
