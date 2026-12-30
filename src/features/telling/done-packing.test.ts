import { describe, expect, it } from "vitest";
import { isTelling } from "./by-rules";
import { asAllPacked, withNoneLeftOut } from "./done-packing";
import type { Meaning } from "./meant";
import { facts, thing } from "./test-trip";

describe("being done with packing", () => {
  it.each([
    ["I'm done packing", "everything is packed"],
    ["Okay, so we’re all done packing!", "Okay, so everything is packed!"],
    ["all set with packing", "everything is packed"],
    ["Packing is finished now.", "everything is packed."],
    [
      "done packing except for my kite",
      "everything is packed except for my kite",
    ],
    ["packing's done minus the kite", "everything is packed minus the kite"],
    ["I've packed, besides the kite", "everything is packed, besides the kite"],
    [
      "The robe is in the tote and I'm done packing",
      "The robe is in the tote and everything is packed",
    ],
    [
      "finished packing my tote apart from the kite",
      "my tote is packed apart from the kite",
    ],
    [
      "Finish packing and leave the kite out",
      "everything is packed except the kite",
    ],
    [
      "finish packing everything leave out the kite and the robe",
      "everything is packed except the kite and the robe",
    ],
    [
      "I'm done packing but leave the kite and the robe out.",
      "everything is packed except the kite and the robe.",
    ],
  ])("%s", (said, plain) => {
    expect(asAllPacked(said)).toBe(plain);
    expect(isTelling(said, "pack", facts().around)).toBe(true);
  });

  it.each([
    "I'm not done packing",
    "I'm almost done packing",
    "I'm done packing for tonight",
    "I finished packing the robe",
    "Are we done packing?",
    "When I'm done packing, remind me to call the vet",
    "Packing is done Thursday",
    "The robe is packed",
    "Finish packing",
    "I need to finish packing and leave the kite out",
    "Remind me to finish packing and leave the kite out",
    "Let's finish packing and leave the kite out",
    "Finish packing tonight and leave the kite out",
    "Finish packing and leave at eight",
  ])("is not %s", (said) => {
    expect(asAllPacked(said)).toBe(said);
  });
});

describe("what is left out where nobody says everything", () => {
  const things = [
    thing("Kite"),
    thing("Hiking boots"),
    thing("Robe"),
    thing("Red scarf"),
  ];
  const ticked = (what: string, bag?: string): Meaning => ({
    do: "pack",
    things: what,
    isPacked: true,
    ...(bag && { bag }),
  });
  const read = (text: string, ...may: Meaning[]) =>
    withNoneLeftOut(
      may.map((one) => ({ said: text, may: [one] })),
      text,
      things,
    ).map(({ may: [one] }) => one);
  const open = (what: string) => ({ do: "unpack", things: what });

  it.each([
    "almost done packing except for the kite",
    "the first bag is done apart from the kite",
    "we got through it all but not the kite",
    "nearly there, other than the kite",
    "good to go besides the kite and the robe",
  ])("never ticks it: %s", (text) => {
    expect(read(text, ticked("kite"))).toEqual([open("kite")]);
    expect(read(text, ticked("the kite", "tote"))).toEqual([open("the kite")]);
  });

  it("keeps the others", () => {
    const text = "robe and scarf are in, but not the kite or the hiking boots";
    expect(read(text, ticked("robe, kite"))).toEqual([
      ticked("robe"),
      open("kite"),
    ]);
    const both = "nearly there except the kite, and I put the robe in the tote";
    expect(read(both, ticked("kite"), ticked("robe", "tote"))).toEqual([
      open("kite"),
      ticked("robe", "tote"),
    ]);
  });

  it("writes down what isn't on the list yet", () => {
    expect(read("nearly there except the lantern", ticked("lantern"))).toEqual([
      { do: "pack", things: "lantern" },
    ]);
  });

  it("leaves a thing alone that is said to be somewhere", () => {
    const where = "nearly there except the kite, that goes in the tote";
    const kite: Meaning = { do: "pack", things: "kite", bag: "tote" };
    expect(read(where, kite)).toEqual([kite]);
    expect(read("besides the robe I packed the kite", ticked("robe"))).toEqual([
      ticked("robe"),
    ]);
  });
});
