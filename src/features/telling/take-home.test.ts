import { describe, expect, it } from "vitest";
import { isTelling, readTold } from "./by-rules";
import { facts } from "./test-trip";
import { answerFor, wordsFor } from "./words";
import { workOut } from "./work-out";

const all = facts();

/** Each row, or the answers there are when it is asked what it is. */
const rows = (said: string) => {
  const { heard, rest } = workOut(readTold(said, all.around), all);
  return [
    ...heard.map(({ may }) => {
      if (may.length > 1) return may.map((one) => answerFor(one, may));
      const { title, detail } = wordsFor(may[0], all.people);
      return `${title} > ${detail.split(",")[0]}`;
    }),
    ...rest.map((one) => `? ${one.said}`),
  ];
};

describe("what is bought there", () => {
  it.each([
    ["I'm going to buy a bottle of birch liqueur", "Bottle of birch liqueur"],
    ["we want to buy a snow globe", "Snow globe"],
    ["bring home some cheddar", "Cheddar"],
    ["pick up a magnet", "Magnet"],
    ["I’m going to buy a cuckoo clock", "Cuckoo clock"],
    ["buy gloves for Grandpa", "Gloves for Grandpa"],
  ])("%s", (said, thing) => {
    expect(rows(said)).toEqual([`${thing} > To take home`]);
    expect(isTelling(said, "plan", all.around)).toBe(true);
  });

  it("is each thing by itself", () => {
    expect(
      rows("buy a cuckoo clock, a scarf for Grandpa and maple fudge"),
    ).toEqual([
      "Cuckoo clock > To take home",
      "Scarf for Grandpa > To take home",
      "Maple fudge > To take home",
    ]);
    expect(rows("get a magnet and a postcard")).toEqual([
      "Magnet > To take home",
      "Postcard > To take home",
    ]);
  });

  it("is a plan with a day, an hour or a place", () => {
    for (const said of [
      "pick up a bottle of gin on Saturday",
      "buy a candle at 3",
      "Buy candles at the Wick Shop on Sunday",
    ]) {
      expect(rows(said).join()).not.toContain("home");
    }
  });

  it("is something to do when it is needed there", () => {
    expect(rows("I need to buy gloves")).toEqual(["Buy gloves > To do"]);
    for (const said of ["buy lift tickets", "buy snacks", "get coffee"]) {
      expect(rows(said).join()).not.toContain("home");
    }
  });

  it("is asked where it could be drunk there", () => {
    expect(rows("get some beer")).toEqual([
      ["To take home", "To do on the trip"],
    ]);
  });
});

describe("a thing with nothing said of it", () => {
  it("is asked about once, in her own words", () => {
    const three = ["To take home", "To pack", "A plan"];
    expect(rows("a jar of honey")).toEqual([three]);
    expect(rows("a zorbtron")).toEqual([three]);
    expect(rows("my zorbtron")).toEqual([["To pack", "A plan"]]);
    expect(rows("Souvenirs")).toEqual([three]);
    expect(isTelling("Souvenirs", "plan", all.around)).toBe(true);
  });

  it("is a plan when it is something that happens", () => {
    for (const said of [
      "a sleigh ride",
      "a cooking class",
      "a nap",
      "a wine tasting",
      "ice castles",
      "a massage",
    ]) {
      expect(isTelling(said, "plan", all.around), said).toBe(false);
    }
  });
});

describe("only things to bring", () => {
  it("are to pack, though nobody said so", () => {
    expect(rows("flat iron, makeup remover and moisturizer")).toEqual([
      "Flat iron > To pack",
      "Makeup remover > To pack",
      "Moisturizer > To pack",
    ]);
    expect(rows("lipstick")).toEqual(["Lipstick > To pack"]);
  });

  it("leaves alone what is as much to do", () => {
    for (const said of ["Nails", "Workout", "skis", "hair and makeup"]) {
      expect(isTelling(said, "plan", all.around), said).toBe(false);
    }
  });

  it("are worn to the plan told right before", () => {
    const [plan, look] = rows("Lunch Sunday at 1. Red dress and gold heels.");
    expect(plan).toBe("Lunch > Sun");
    expect(look).toContain("Red dress");
    expect(look).not.toContain("To pack");
  });
});
