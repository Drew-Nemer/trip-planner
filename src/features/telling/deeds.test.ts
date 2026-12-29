import { describe, expect, it } from "vitest";
import type { Leg } from "@/features/packing/leg";
import { readTold } from "./by-rules";
import { deedsFor } from "./deeds";
import type { Facts } from "./facts";
import { ANN, facts } from "./test-trip";
import { workOut } from "./work-out";

/** All of it saved with the first answer to every question. */
function saving(text: string, more: Partial<Facts> = {}, leg: Leg = "out") {
  const all = facts(more);
  const { heard } = workOut(readTold(text, all.around), all);
  return deedsFor(
    heard.map(({ may: [first] }) => first),
    leg,
  );
}

describe("deedsFor", () => {
  it("saves things of one person together, by bag", () => {
    const { deeds, taps } = saving(
      "Pack 3 sweaters in the blue suitcase. Pack a hat. Pack gloves in the blue suitcase",
    );
    expect(deeds).toEqual([
      {
        do: "pack",
        who: ANN.id,
        isPacked: false,
        to: [
          { bagId: "suitcase", things: "3 Sweaters, Gloves" },
          { bagId: null, things: "Hat" },
        ],
      },
    ]);
    expect(taps.ticks).toEqual([]);
  });

  it("ticks what is packed on the phone, and moves it to its bag", () => {
    const { deeds, taps } = saving("I put the red dress in the blue suitcase");
    expect(deeds).toEqual([
      { do: "place", ids: ["red-dress"], bagId: "suitcase" },
    ]);
    expect(taps.ticks).toEqual([{ ids: ["red-dress"], isPacked: true }]);
  });

  it("takes a packed thing out of the bag when it stays at home", () => {
    const { deeds, taps } = saving("Leave the swimsuit at home");
    expect(deeds).toEqual([{ do: "leave", ids: ["swimsuit"] }]);
    expect(taps.ticks).toEqual([{ ids: ["swimsuit"], isPacked: false }]);
  });

  it("only sends what changes of a plan", () => {
    const { deeds } = saving("Move the spa to Sunday at 2");
    expect(deeds).toMatchInlineSnapshot(`
      [
        {
          "change": {
            "day": "2027-03-07",
            "start_time": "14:00",
          },
          "do": "change",
          "id": "plan-5",
        },
      ]
    `);
  });
});
