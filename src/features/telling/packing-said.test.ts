import { describe, expect, it } from "vitest";
import { isTelling, readTold } from "./by-rules";
import { withWhatIsLost } from "./left-out";
import { facts, THINGS, thing } from "./test-trip";
import { answerFor, wordsFor } from "./words";
import { workOut } from "./work-out";

const all = facts({
  things: [
    ...THINGS,
    thing("Tank tops", { quantity: 3 }),
    thing("Ski goggles"),
  ],
});

/** Each row as it is shown, or its answers, and why the rest is none. */
const rows = (said: string) => {
  const told = withWhatIsLost(readTold(said, all.around));
  const { heard, rest } = workOut(told, all);
  return [
    ...heard.map(({ may }) => {
      if (may.length > 1) return may.map((one) => answerFor(one, may));
      const { title, detail } = wordsFor(may[0], all.people);
      return `${title} > ${detail}`;
    }),
    ...rest.map(({ said: words, why }) => `? ${why ?? words}`),
  ];
};
const packs = (said: string) => isTelling(said, "pack", all.around);

describe("said on the packing list", () => {
  it("changes how many there are", () => {
    const now = (count: number) => [
      `${count} Tank tops > On your packing list`,
    ];
    expect(rows("change the tank tops to five")).toEqual(now(5));
    expect(rows("make the tank tops 2")).toEqual(now(2));
    expect(rows("I need one more tank top")).toEqual(now(4));
    expect(rows("two more tank tops")).toEqual(now(5));
    // What isn't there yet is new.
    expect(rows("another belt")).toEqual(["Belt > To pack, for Ann"]);
  });

  it("still moves a plan to an hour", () => {
    expect(rows("change the ski lesson to 2")[0]).toContain("2 PM");
  });

  it("takes off what is not needed", () => {
    for (const said of [
      "I don't need the ski goggles I'm borrowing some",
      "take the ski goggles out",
      "no wait not the ski goggles",
    ]) {
      expect(rows(said), said).toEqual(["Ski goggles > Stays at home"]);
    }
    expect(rows("I haven't packed the ski goggles yet")).toEqual([
      "? Not packed yet.",
    ]);
  });

  it("puts all of it, or all that is named, in one bag", () => {
    expect(rows("put everything in the suitcase")[0]).toContain(
      "Goes in Blue suitcase",
    );
    expect(rows("my passport and sunscreen go in the suitcase")).toEqual([
      "Passport > To pack, for Ann, in Blue suitcase",
      "Sunscreen > To pack, for Ann, in Blue suitcase",
    ]);
    expect(rows("put passport sunscreen and gum in my tote")).toEqual([
      "Passport > To pack, for Ann, no tote among the bags yet",
      "Sunscreen > To pack, for Ann, no tote among the bags yet",
      "Gum > To pack, for Ann, no tote among the bags yet",
    ]);
    expect(rows("put everything in my tote")).toEqual([
      "? This trip has no bag called “tote” yet.",
    ]);
  });

  it("asks what comes of something forgotten", () => {
    expect(rows("I forgot my hairbrush")).toHaveLength(1);
    expect(rows("I forgot my hairbrush")[0]).toHaveLength(2);
  });

  it("is told, and no thing by that long name", () => {
    for (const said of [
      "I forgot my hairbrush",
      "my passport and sunscreen go in the suitcase",
      "two more tank tops",
      "no wait not the ski goggles",
      "buy hand warmers",
      "Lunch at noon on Sunday, a candle for Grandpa, and pack my slippers",
      "The long blue dress with gold sandals and a shawl for Sunday lunch",
    ]) {
      expect(packs(said), said).toBe(true);
    }
  });

  it("is a list where it only names things", () => {
    for (const said of [
      "boots, a zorbtron",
      "my zorbtron",
      "change of clothes",
      "snacks for the train",
      "Hat and gloves for skating",
    ]) {
      expect(packs(said), said).toBe(false);
    }
  });
});

describe("nothing named gets lost", () => {
  it("wears every piece of it", () => {
    for (const said of [
      "The long blue dress with gold sandals and a shawl for the spa",
      "For the spa the long blue dress with gold sandals and a shawl",
    ]) {
      const [look, ...more] = rows(said);
      expect(look).toContain("ong blue dress, Gold sandals, and Shawl");
      expect(more).toEqual([]);
    }
  });

  it("keeps who a gift is for, and which thing one is", () => {
    expect(rows("Buy a candle. It's a present for Grandpa")).toEqual([
      "Candle for Grandpa > To take home, for Ann",
    ]);
    expect(rows("Buy a candle. Get one for Nadia too")).toEqual([
      "Candle > To take home, for Ann",
      "Candle for Nadia > To take home, for Ann",
    ]);
    expect(rows("I found a wool blanket for Grandpa")).toEqual([
      "Wool blanket for Grandpa > To pack, for Ann",
    ]);
  });

  it("asks about the one thing nobody knows in a list", () => {
    expect(rows("boots gloves and a zorbtron")).toEqual([
      "Boots > To pack, for Ann",
      "Gloves > To pack, for Ann",
      ["To pack", "A plan"],
    ]);
  });

  it("adds what a rule would have dropped", () => {
    const told = [
      {
        said: "the scarf with silver heels",
        may: [{ do: "wear" as const, things: "silver heels" }],
      },
    ];
    expect(withWhatIsLost(told)).toEqual([
      ...told,
      { said: "the scarf", may: [] },
    ]);
  });
});
