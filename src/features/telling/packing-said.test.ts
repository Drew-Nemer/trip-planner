import { describe, expect, it } from "vitest";
import { parseQuickAdd } from "@/features/packing/quick-add";
import { isSure, isTelling, readTold } from "./by-rules";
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
      "? On your list, not packed yet: Ski goggles.",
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

  describe("everything else", () => {
    const [SUITCASE, CARRY_ON] = all.bags;
    const inCarryOn = { bag_id: CARRY_ON.id, bag: CARRY_ON.name };
    const KEPT = [
      thing("Passport", inCarryOn),
      thing("Phone charger", { ...inCarryOn, packed: true }),
    ];
    const OPEN = [thing("Umbrella"), thing("Slippers", { packed: true })];
    /** What each row does, with the names of the things and their bag. */
    const does = (said: string, things = [...KEPT, ...OPEN]) => {
      const trip = facts({ things });
      const { heard, rest } = workOut(readTold(said, trip.around), trip);
      return [
        ...heard.map(({ may: [step] }) =>
          step.do === "place" || step.do === "tick"
            ? `${step.do} ${step.items.map(({ name }) => name).join(", ")} > ${step.bag?.name}`
            : step.do,
        ),
        ...rest.map(({ said: words, why }) => `? ${why ?? words}`),
      ];
    };
    const LOOSE = `place Umbrella, Slippers > ${SUITCASE.name}`;

    it("leaves a filled bag as it is", () => {
      for (const said of [
        "put everything else in the suitcase",
        "everything else goes in the suitcase",
        "put the rest in the suitcase",
        "put the rest of my stuff in the suitcase",
        "put everything in the suitcase",
      ]) {
        expect(does(said), said).toEqual([LOOSE]);
      }
    });

    it("takes along what they share, into a bag", () => {
      const things = [...KEPT, ...OPEN, thing("Shampoo", { person_id: null })];
      expect(does("put everything else in the suitcase", things)).toEqual([
        `place Umbrella, Slippers, Shampoo > ${SUITCASE.name}`,
      ]);
    });

    it("leaves what went into a bag in the same breath", () => {
      const things = [...KEPT, ...OPEN, thing("Sunglasses")];
      expect(
        does(
          "put my sunglasses in the carry-on and everything else in the suitcase",
          things,
        ),
      ).toEqual([`place Sunglasses > ${CARRY_ON.name}`, LOOSE]);
      expect(
        rows(
          "put the umbrella in the carry-on and the red dress in the suitcase",
        ),
      ).toEqual([
        "Umbrella > Goes in Carry-on",
        "Red dress > Goes in Blue suitcase",
      ]);
    });

    it("moves things that have a bag only for all of them", () => {
      expect(does("put everything else in the suitcase", KEPT)).toEqual([
        "? Everything is in a bag already.",
      ]);
      expect(does("put everything in the suitcase", KEPT)).toEqual([
        `place Passport, Phone charger > ${SUITCASE.name}`,
      ]);
      expect(does("put everything in the carry-on", KEPT)).toEqual([
        `? All of it is in ${CARRY_ON.name} already.`,
      ]);
    });

    it("leaves out what is said to stay out", () => {
      for (const said of [
        "put everything in the suitcase except the umbrella",
        "put everything except the umbrella in the suitcase",
        "everything but the umbrella goes in the suitcase",
        "put everything in the suitcase but not the umbrella",
      ]) {
        expect(does(said), said).toEqual([`place Slippers > ${SUITCASE.name}`]);
      }
      for (const said of [
        "everything is packed except my umbrella",
        "I packed everything except the umbrella",
        "everything's packed but the umbrella",
        "I'm all packed except for the umbrella",
        "all packed apart from the umbrella because it's still wet",
        "Everything is packed. Except the umbrella.",
      ]) {
        expect(does(said), said).toEqual(["tick Passport > undefined"]);
      }
      const shown = rows("everything is packed except the umbrella and boots");
      expect(shown[0]).toMatch(
        /> Packed, without Black boots, Snow boots, and Umbrella$/,
      );
    });

    it("lists what is missing, and asks about what nobody knows", () => {
      expect(does("everything is packed except my hairbrush")).toEqual([
        "tick Passport, Umbrella > undefined",
        "pack",
      ]);
      expect(does("everything is packed except the zorbtron")).toEqual([
        expect.stringContaining("isn’t on your packing list"),
      ]);
      // A whole group by its name.
      expect(does("everything is packed except my shoes")).toEqual([
        "tick Passport, Umbrella > undefined",
        // Those that were ticked before come off.
        "tick Slippers > undefined",
      ]);
      expect(rows("everything is packed except my shoes")[0]).toContain(
        "without Black boots and Snow boots",
      );
    });

    it("knows the bag from what is in it", () => {
      const things = [...KEPT, ...OPEN, thing("Scarf", inCarryOn)];
      const inIt = [`tick Passport, Scarf > ${CARRY_ON.name}`];
      for (const said of [
        "the carry-on is packed",
        "everything in the carry-on is packed",
        "I packed everything in the carry-on",
      ]) {
        expect(does(said, things), said).toEqual(inIt);
      }
      expect(does("the carry-on is packed except the scarf", things)).toEqual([
        `tick Passport > ${CARRY_ON.name}`,
      ]);
      expect(does("take everything out of the carry-on", things)).toEqual([
        `tick Phone charger > undefined`,
      ]);
      expect(does("my bags are packed", things)).toEqual([
        "tick Passport, Umbrella, Scarf > undefined",
      ]);
      expect(does("the suitcase is packed", KEPT)).toEqual([
        `? Nothing on your packing list is in ${SUITCASE.name} yet.`,
      ]);
    });

    it("doesn't tick what she spoke of before it", () => {
      expect(
        does("the umbrella isn't packed yet but everything else is packed"),
      ).toEqual([
        "tick Passport > undefined",
        "? On your list, not packed yet: Umbrella.",
      ]);
      expect(
        does("I put the umbrella in the carry-on and packed everything else"),
      ).toEqual([
        `tick Umbrella > ${CARRY_ON.name}`,
        "tick Passport > undefined",
      ]);
    });

    it("leaves out what a second thought names", () => {
      const ticked = "tick Passport > undefined";
      for (const said of [
        "everything is packed, only my umbrella is still drying",
        "Everything's packed. The umbrella isn't.",
        "all packed, just need to add the umbrella",
        "I'm all packed. I still need the umbrella",
        "Everything is packed. No wait, not the umbrella",
        "everything is packed but I need to buy an umbrella",
        "everything is packed, but I can't find my umbrella",
        "Everything's packed. I lost my umbrella",
      ]) {
        const [first, ...others] = does(said);
        expect(first, said).toBe(ticked);
        expect(others.join(), said).not.toMatch(/tick|place/);
      }
      const things = [...KEPT, ...OPEN, thing("Black boots")];
      for (const said of [
        "everything goes in the suitcase, not the boots though",
        "everything goes in the suitcase. I'll wear the boots",
      ]) {
        expect(does(said, things)[0], said).toBe(LOOSE);
        expect(does(said, things).join(), said).not.toContain("leave");
      }
      expect(rows("everything is packed, the umbrella isn't")[0]).toMatch(
        /, without Umbrella$/,
      );
    });

    it("ticks nothing where nobody can tell what stays out", () => {
      for (const said of [
        "everything is packed, just waiting on my zorbtron",
        "everything goes in the suitcase but leave the umbrella out",
        "I packed everything but the umbrella and the passport are still wet",
      ]) {
        for (const row of does(said)) expect(row, said).toMatch(/^\?/);
      }
    });

    it("needs no name for the thing at the start of it", () => {
      for (const said of [
        "everything but my umbrella and the passport is packed",
        "everything is packed except my umbrella and the passport",
      ]) {
        expect(does(said, [...KEPT, ...OPEN, thing("Scarf")]), said).toEqual([
          "tick Scarf > undefined",
        ]);
      }
      expect(
        does("everything but the umbrella is packed and dinner is at 7")[0],
      ).toBe("tick Passport > undefined");
      // "So" in "the socks" is no reason for anything.
      expect(does("everything is packed except the socks")).toEqual([
        "tick Passport, Umbrella > undefined",
        "pack",
      ]);
    });

    it("takes a thing and all the others at once", () => {
      expect(
        does("put my umbrella and everything else in the suitcase"),
      ).toEqual([
        `place Umbrella > ${SUITCASE.name}`,
        `place Slippers > ${SUITCASE.name}`,
      ]);
      for (const said of ["all packed", "I'm all packed!", "I packed it all"]) {
        expect(does(said), said).toEqual([
          "tick Passport, Umbrella > undefined",
        ]);
      }
    });

    it("ticks all of it beside something that has nothing to do with it", () => {
      for (const said of [
        "Everything is packed! I can't wait",
        "Everything is packed. Remind me to call the hotel",
        "Everything is packed and dinner is at 7",
      ]) {
        expect(does(said)[0], said).toBe("tick Passport, Umbrella > undefined");
      }
    });

    it("has no need of the model where that is all of it", () => {
      const { around } = facts();
      for (const said of [
        "everything is packed",
        "everything is packed except my umbrella",
        "put everything else in the suitcase",
      ]) {
        expect(isSure(said, around), said).toBe(true);
      }
      for (const said of [
        "everything is packed except my umbrella and dinner is at 7",
        "everything goes in the suitcase but leave the umbrella out",
      ]) {
        expect(isSure(said, around), said).toBe(false);
      }
    });

    it("ticks nothing that is in another bag", () => {
      expect(does("I packed everything in the suitcase")).toEqual([
        `tick Umbrella > ${SUITCASE.name}`,
      ]);
      expect(does("everything is packed")).toEqual([
        "tick Passport, Umbrella > undefined",
      ]);
    });
  });

  it("lists a pair of something, and pairs nothing", () => {
    expect(rows("I need a pair of jeans and a sweater")).toEqual([
      "Jeans > To pack, for Ann",
      "Sweater > To pack, for Ann",
    ]);
  });

  it("adds to a bag what is asked for politely", () => {
    for (const said of [
      "can you add a scarf and slippers to the suitcase",
      "Could you please add a scarf and slippers to the suitcase?",
      "add a scarf and slippers to the suitcase",
    ]) {
      expect(packs(said), said).toBe(true);
      expect(rows(said), said).toEqual([
        "Scarf > To pack, for Ann, in Blue suitcase",
        "Slippers > To pack, for Ann, in Blue suitcase",
      ]);
    }
    expect(
      parseQuickAdd("can you add a parasol").map(({ name }) => name),
    ).toEqual(["Parasol"]);
  });

  it("makes no second one of what they share", () => {
    expect(rows("pack the toothpaste")).toEqual([
      "? On your packing list already.",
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

describe("two things with an and between them", () => {
  const list = facts({
    things: [
      ...THINGS,
      ...["Lash glue", "White scarf", "Ski jacket", "Mac and cheese"].map(
        (name) => thing(name),
      ),
    ],
  });
  const ticked = (named: string) => {
    const { heard } = workOut(
      [{ said: named, may: [{ do: "pack", things: named, isPacked: true }] }],
      list,
    );
    return heard.map(({ may }) =>
      may.map((one) => wordsFor(one, list.people).title).join(" or "),
    );
  };

  it("are two where each is on the list, by its last word too", () => {
    for (const said of ["the umbrella and glue", "umbrella & glue"]) {
      expect(ticked(said), said).toEqual(["Umbrella", "Lash glue"]);
    }
    expect(ticked("my glue and umbrella")).toEqual(["Lash glue", "Umbrella"]);
  });

  it("are one name where they only describe it, or are on the list so", () => {
    expect(ticked("mac and cheese")).toEqual(["Mac and cheese"]);
    expect(ticked("the black and white scarf")).toEqual([
      "White scarf or Black and white scarf",
    ]);
    expect(ticked("the ski and snow boots")).toEqual([
      "Black boots or Snow boots or Ski and snow boots",
    ]);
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

  it("hears a thing taken back in the same breath", () => {
    const said: [string, string[]][] = [
      ["pack jeans, I mean leggings", ["Leggings"]],
      ["pack a wig, a belt and a robe, no wait not the wig", ["Belt", "Robe"]],
      ["bring three hats. Actually two hats", ["2 Hats"]],
      ["hats and slippers, never mind the slippers", ["Hats"]],
      ["a robe and the camera, scratch that", ["Robe"]],
      ["bring slippers, wait, also a robe", ["Slippers", "Robe"]],
    ];
    for (const [words, things] of said) {
      expect(packs(words), words).toBe(true);
      expect(rows(words), words).toEqual(
        things.map((name) => `${name} > To pack, for Ann`),
      );
    }
    expect(rows("the green boots, not the black ones")).toEqual([
      "Green boots > To pack, for Ann",
      "Black boots > Stays at home",
    ]);
    expect(rows("4 tank tops")).toEqual(["4 Tank tops > On your packing list"]);
  });

  it("puts things in a bag, also in passing", () => {
    expect(rows("pack my skates and put them in the suitcase")).toEqual([
      "Skates > To pack, for Ann, in Blue suitcase",
    ]);
    expect(rows("a robe and put the ski goggles in the carry-on")).toEqual([
      "Robe > To pack, for Ann",
      "Ski goggles > Goes in Carry-on",
    ]);
    expect(rows("umbrella in the carry on")).toEqual([
      "Umbrella > Goes in Carry-on",
    ]);
    expect(rows("put my ID in my purse")).toEqual([
      "ID > To pack, for Ann, no purse among the bags yet",
    ]);
  });

  it("knows a thing by what it is for, and a look by its plan", () => {
    const plans = (said: string) => isTelling(said, "plan", all.around);
    expect(plans("snacks for the drive")).toBe(true);
    expect(rows("snacks for the drive")).toEqual([
      "Snacks for the drive > To pack, for Ann",
    ]);
    expect(plans("a robe for the pool")).toBe(true);
    // No hike is on the plan, and the gloves come along anyway.
    expect(rows("gloves for the hike")).toEqual(["Gloves > To pack, for Ann"]);
    expect(rows("a red dress for skating")[0]).toMatch(
      /^Red dress > .*Skating/,
    );
  });

  it("takes home what is said to go there", () => {
    expect(rows("we got some fudge to take home")).toEqual([
      "Fudge > To take home, for Ann",
    ]);
  });

  it("keeps every thing of a breath without commas", () => {
    expect(
      rows("I still need my sunscreen lip balm my hand cream and a robe"),
    ).toEqual(
      ["Sunscreen", "Lip balm", "Hand cream", "Robe"].map(
        (name) => `${name} > To pack, for Ann`,
      ),
    );
  });

  it("takes the verb in front of things for no thing, on their own line too", () => {
    const names = (said: string) => parseQuickAdd(said).map(({ name }) => name);
    expect(names("Pack my boots and a scarf")).toEqual(["Boots", "Scarf"]);
    expect(names("Pack my ukulele")).toEqual(["Ukulele"]);
    expect(names("Pack boots, a zorbtron, scarf")).toEqual([
      "Boots",
      "Zorbtron",
      "Scarf",
    ]);
    expect(names("Take the hat")).toEqual(["Hat"]);
    expect(names("Remember the zorbtron")).toEqual(["Zorbtron"]);
    // These are things, or none, with that word in them.
    expect(names("Packing cubes")).toEqual(["Packing cubes"]);
    expect(names("Pack of gum")).toEqual(["Pack of gum"]);
    expect(rows("Pack my boots and a scarf")).toEqual([
      "Boots > To pack, for Ann",
      "Scarf > To pack, for Ann",
    ]);
  });
});
