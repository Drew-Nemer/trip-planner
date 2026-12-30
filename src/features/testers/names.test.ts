import { describe, expect, test } from "vitest";
import { PANEL_WORDS, SCREENS, screenOf, THINGS, thingFor } from "./names";

const at = (address: string) => screenOf(new URL(address, "https://a.test"));
const TRIP = "/s/a-private-key/t/2d14342b";

describe("the words", () => {
  test("the database takes every one of them", () => {
    for (const word of [...SCREENS, ...PANEL_WORDS, ...THINGS]) {
      expect(word).toMatch(/^[a-z][a-z ]{0,39}$/);
    }
  });
});

describe("a screen by its address", () => {
  test.each([
    ["/s/a-private-key", "all trips"],
    [TRIP, "day list"],
    [`${TRIP}/board`, "path"],
    [`${TRIP}/board?days=1`, "one day"],
    [`${TRIP}/packing`, "packing"],
    [`${TRIP}/packing?bag=all`, "all bags"],
    [`${TRIP}/packing?bag=1a2b`, "one bag"],
    [`${TRIP}/outfits?look=1a2b`, "one look"],
    ["/s/a-private-key/profile/1a2b", "a person"],
    [`${TRIP}/something-new`, "another page"],
  ])("%s", (address, screen) => {
    expect(at(address)).toBe(screen);
  });
});

describe("a control by its label", () => {
  test.each([
    ["Undo", "undo"],
    ["Add a plan", "add a plan"],
    ["Add something else", "add something"],
    ["The day before, Saturday, January 2", "arrow"],
    ["Brunch at the inn. Change the time", "change the time"],
    ["Saturday, 10 AM. Change the day or time", "change the time"],
    ["Grey wool socks, still to pack", "a thing to pack"],
    ["Grey wool socks, still to pack. Change it", "a part of the figure"],
    ["Locked. Unlock this outfit", "lock"],
    // Taps from before the word changed are read again by the same patterns.
    ["The look after, Dinner, Sat 7 PM", "arrow"],
    ["The outfit after, Dinner, Sat 7 PM", "arrow"],
  ])("%s", (label, word) => {
    expect(thingFor(label)).toBe(word);
  });

  test("what no pattern knows has no word, so none of it is kept", () => {
    expect(thingFor("Dinner with Nora at the old mill")).toBeUndefined();
  });

  test("a name inside a label never comes along", () => {
    for (const label of ["Pack Nora’s ring", "Delete Dinner with Theo"]) {
      expect(THINGS).toContain(thingFor(label));
    }
  });
});
