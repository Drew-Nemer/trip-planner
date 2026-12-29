import { describe, expect, it } from "vitest";
import { GARMENT_SUGGESTIONS, slotByName } from "../garments";
import { drawFigure, lookFor } from "./croquis";
import { shaggy } from "./fur";
import { drawPicture } from "./piece";

const look = (name: string) => lookFor(name, slotByName(name) ?? "top");

describe("every piece the app suggests", () => {
  it.each(GARMENT_SUGGESTIONS)("%s has a place and a picture", (name) => {
    expect(slotByName(name)).not.toBeNull();
    const drawn = look(name);
    if (!drawn) throw new Error(`${name} has no drawing`);
    for (const { d } of [...drawPicture(drawn).shapes, ...drawFigure([drawn])])
      expect(d).not.toMatch(/NaN|undefined|Infinity/);
  });
});

describe("what a name asks for", () => {
  it.each([
    ["Fur vest", { material: "fur", sleeves: false }],
    ["Fur-trimmed parka", { style: "puffer", trim: true, hood: true }],
    ["Banker stripe shirt", { print: "pinstripe", contrast: true }],
    ["Navy pinstripe suit trousers", { print: "pinstripe", draw: "pants" }],
    ["Navy waistcoat", { draw: "outer", style: "waistcoat" }],
    ["Quarter-zip pullover", { closure: "halfzip", neck: "turtle" }],
    ["Black bodysuit", { draw: "top", body: true }],
    ["Black fishnet tights", { draw: "tights", material: "net" }],
    ["Black thigh-high stockings", { draw: "tights", height: "thigh" }],
    ["White knee socks", { draw: "socks", height: "knee" }],
    ["One-shoulder top", { neck: "oneshoulder", sleeve: "none" }],
    ["Grey sweatshirt", { sleeve: "long" }],
    ["Ugg boots", { style: "snow" }],
    ["Reading glasses", { draw: "accessory", clear: true }],
    ["Tuxedo", { draw: "set" }],
    // Each of these was once drawn as something else.
    ["Leg gaiters", { style: "leg-warmers" }],
    ["Neck gaiter", { style: "gaiter" }],
    ["Ski bib", { draw: "jumpsuit", neck: "straps", sleeve: "none" }],
    ["Ski suit", { draw: "jumpsuit", sleeve: "long" }],
    ["Black fascinator", { style: "fascinator" }],
    ["Zip-up hoodie", { hood: true, closed: true }],
    ["Open zip-up hoodie", { hood: true, closed: false }],
    ["Brown leather briefcase", { draw: "bag", color: "#7a5236" }],
    ["Satin slip skirt", { draw: "skirt", shape: "pencil" }],
    ["Black slip", { draw: "dress", under: true }],
    ["White slip-on sneakers", { draw: "shoes", style: "sneakers" }],
    ["Black lace teddy", { body: true, neck: "straps", material: "lace" }],
    ["Teddy coat", { style: "coat", material: "fuzzy" }],
    ["Floral kimono", { style: "cardigan", closure: "none", sleeves: true }],
    ["Kilt", { draw: "skirt", shape: "pleated", print: "plaid" }],
    ["Undershirt", { sleeve: "short", color: "#fbf9f3" }],
    ["Tuxedo shirt", { neck: "collar", color: "#fbf9f3" }],
    ["Striped swimsuit", { draw: "swim", print: "stripes" }],
    ["Striped suit", { draw: "set", print: "pinstripe" }],
    ["Navy Fair Isle sweater", { print: "fairisle", sleeve: "long" }],
    ["Hawaiian shirt", { print: "floral", sleeve: "short" }],
    ["Black blazer dress", { draw: "dress", neck: "v", sleeve: "long" }],
    ["Harem pants", { leg: "jogger" }],
  ])("%s", (name, asked) => {
    expect(look(name)).toMatchObject(asked);
  });
});

it("keeps a swim cover-up apart from a swimsuit, and lingerie from a dress", () => {
  expect(look("Swim cover-up")).toMatchObject({ draw: "dress" });
  expect(slotByName("Lace lingerie set")).toBe("under");
  expect(slotByName("Knit set")).toBe("dress");
});

describe("shaggy", () => {
  it("gives an outline tufts, and leaves circles alone", () => {
    const square = "M0 0L40 0L40 40L0 40Z";
    expect(shaggy(square).split("L").length).toBeGreaterThan(20);
    expect(shaggy("M1 2a3 3 0 1 1 6 0Z")).toBe("M1 2a3 3 0 1 1 6 0Z");
  });
});
