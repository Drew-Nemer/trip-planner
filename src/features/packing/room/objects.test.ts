import { describe, expect, test } from "vitest";
import { objectNamed, objectOf } from "./objects";

/** Outside the app, an imported picture is just its address. */
const drawingOf = (name: string) =>
  String(objectNamed(name)?.image).match(/thing-([a-z-]+)/)?.[1];

describe("objectNamed", () => {
  test.each([
    ["Umbrella", "umbrella"],
    ["Phone", "phone"],
    ["Phone charger", "charger"],
    ["iPad charger", "charger"],
    ["iPad", "tablet"],
    ["Allergy pills", "pills"],
    ["Pill organizer", "pillweek"],
    ["Glasses case", "glassescase"],
    ["Reading glasses", "glasses"],
    ["Lip balm", "lipbalm"],
    ["Hairbrush", "hairbrush"],
    ["Dry shampoo", "hairspray"],
    ["Boarding pass", "papers"],
    ["ID", "idcard"],
    ["Zip bag for liquids", "shampoo"],
    ["Bag for wet things", "laundrybag"],
    ["Sleeping bag", "blanket"],
    ["Fashion tape", "bandaids"],
  ])("%s is drawn as %s", (name, drawing) => {
    expect(drawingOf(name)).toBe(drawing);
  });

  test.each([
    "Sun glasses",
    "Prescription sunglasses",
    "Swim goggles",
    "Dress shoes",
    "Black dress",
    "Ski jacket",
    "Lucky stone",
  ])("%s has no small drawing", (name) => {
    expect(drawingOf(name)).toBeUndefined();
  });
});

test("what a name says nothing about is drawn as its kind", () => {
  expect(objectOf("health")).toBeDefined();
  expect(objectOf("clothing")).toBeUndefined();
});
