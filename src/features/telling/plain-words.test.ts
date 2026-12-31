import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";
import { readByModel } from "./by-model";
import { inFullFor, isTelling, leavesDayOpen, readTold } from "./by-rules";
import { inPlainWords } from "./plain-words";
import { dressed, facts, THINGS, thing } from "./test-trip";
import { isInALook } from "./told-looks";
import { inHerWords } from "./turned";
import { answerFor, wordsFor } from "./words";
import { workOut } from "./work-out";

vi.mock("server-only", () => ({}));

const { looks, things = THINGS } = dressed();
const all = facts({
  looks,
  things: [
    ...things,
    thing("Hair dryer"),
    thing("Night cream", { packed: true }),
    // What no part of a look is named for.
    thing("Clogs", { category: "shoes" }),
  ],
});

/** Each row as it is shown, with its answers, and why the rest is none. */
function shown(meant: ReturnType<typeof readTold>) {
  const { heard, rest } = workOut(meant, all);
  return [
    ...heard.map(({ may }) => {
      const { title, was, detail } = wordsFor(may[0], all.people);
      const row = [title, was && `not ${was}`, detail].filter(Boolean);
      const answers = may.map((step) => answerFor(step, may)).join(" / ");
      return `${row.join(" | ")}${may.length > 1 ? ` | ${answers}?` : ""}`;
    }),
    ...rest.map(({ said, why }) => `? ${why ?? said}`),
  ];
}
const rows = (text: string) =>
  shown(readTold(inPlainWords(text, isInALook(all)).plain, all.around));

const NOTHING = {
  day: null,
  lastDay: null,
  startsAt: null,
  endsAt: null,
  part: null,
  note: null,
  newName: null,
  bag: null,
  wornFor: null,
  insteadOf: null,
  wearer: null,
  isBooked: false,
};
type Answer = { said: string; may: object[] };
/** What the app makes of an answer the model might give. */
async function answered(text: string, ...items: Answer[]) {
  const model = new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [
        {
          type: "text",
          text: JSON.stringify({
            items: items.map(({ said, may }) => ({
              said,
              isQuestion: false,
              may: may.map((one) => ({ ...NOTHING, ...one })),
            })),
          }),
        },
      ],
      finishReason: { unified: "stop", raw: undefined },
      usage: {
        inputTokens: {
          total: 10,
          noCache: 10,
          cacheRead: undefined,
          cacheWrite: undefined,
        },
        outputTokens: { total: 20, text: 20, reasoning: undefined },
      },
      warnings: [],
    }),
  });
  const meant = await readByModel(text, all, model);
  return { rows: shown(meant ?? []), sent: model.doGenerateCalls[0]?.prompt };
}

describe("what stays out until they go", () => {
  const OPEN = ["? On your list, not packed yet: Hair dryer."];

  it.each([
    "Leave the hair dryer out for the morning",
    "Leave my hair dryer out until we leave",
    "Please keep the hair dryer out for tomorrow morning",
    "Leave out the hair dryer for now",
    "Leave the hair dryer out so I can use it tomorrow",
    "Leave the hair dryer out of the suitcase",
    "Hair dryer stays out tonight",
    "Set the hair dryer aside for the morning",
    "Pack the hair dryer last",
    "Pack the hair dryer right before we go",
    "Don't pack the hair dryer yet",
    "I still need the hair dryer in the morning",
  ])("is on the list and not packed yet: %s", (text) => {
    expect(rows(text)).toEqual(OPEN);
    for (const into of ["plan", "pack", "look"] as const) {
      expect(isTelling(text, into, all.around), into).toBe(true);
    }
  });

  it("comes out again where it was ticked", () => {
    expect(rows("Leave the night cream out for the morning")).toEqual([
      "Night cream | Not packed",
    ]);
  });

  it("goes on the list where it isn't on it", () => {
    expect(rows("Leave the retainer and the hair dryer out tonight")).toEqual([
      "Retainer | To pack, for Ann",
    ]);
  });

  it("is told beside a plan", () => {
    const [plan, why] = rows(
      "Sledding Sunday at 2, leave the hair dryer out for the morning",
    );
    expect(plan).toContain("Sledding");
    expect([why]).toEqual(OPEN);
  });

  it("still stays at home where that is said", () => {
    expect(rows("Leave the umbrella at home")).toEqual([
      "Umbrella | Stays at home",
    ]);
  });

  it.each([
    "Pack the red dress for Friday",
    "Pack a sweater for the drive",
    "Eat out tonight",
    "Leave the dog out",
    "Let the kids stay out until 9",
  ])("is something else: %s", (text) => {
    expect(inPlainWords(text)).toEqual({ plain: text, turns: [] });
  });

  it("is never left at home by the model", async () => {
    const said = "leave the hair dryer out for the morning";
    for (const does of ["unpack", "leave-home"]) {
      const { rows, sent } = await answered(said, {
        said,
        may: [{ do: does, what: "hair dryer" }],
      });
      expect(rows, does).toEqual(OPEN);
      expect(JSON.stringify(sent)).toContain(
        "I haven't packed the hair dryer yet",
      );
    }
  });

  it("is shown in her own words", () => {
    const text = "Leave the hair dryer out for the morning";
    const { plain, turns } = inPlainWords(text);
    const { rest } = workOut(readTold(plain, all.around), all);
    expect(rest[0].said).not.toBe(text);
    expect(inHerWords(rest, turns)[0].said).toBe(text);
  });
});

describe("done packing but for the morning", () => {
  it.each([
    "Finish packing but leave the hair dryer out for the morning",
    "Finish packing and leave out the hair dryer until we go",
    "I'm done packing, just leave the hair dryer out for tonight",
    "Everything is packed except the hair dryer for the morning",
  ])("ticks the rest and not that: %s", (text) => {
    const [first, ...others] = rows(text);
    expect(first).toMatch(/ \| Packed, without Hair dryer$/);
    expect(others).toEqual([]);
  });

  it("goes on with what comes after it", () => {
    const [first, next, ...others] = rows(
      "Finish packing, leave the hair dryer out for the morning and head out at 9",
    );
    expect(first).toMatch(/ \| Packed, without Hair dryer$/);
    expect(next).toMatch(/^Head out .*9 AM$/);
    expect(others).toEqual([]);
  });

  it("ticks nothing where it isn't said to be done", () => {
    expect(rows("Pack everything except the hair dryer")).toEqual([
      "? Once it’s in, say “everything is packed”, and “except” for what isn’t.",
    ]);
    expect(rows("Pack both boots")).toEqual([
      "? On your packing list already.",
    ]);
  });
});

describe("one piece for another", () => {
  const DINNER =
    "Clogs | not Black boots | On Ann’s outfit for Dinner at Doc Ponds, Fri, Mar 5";
  const RINK =
    "Clogs | not Black boots | On Ann’s outfit for Skating, Sat, Mar 6";
  const WHICH = `${DINNER} | Dinner at Doc Ponds, Fri, Mar 5 / Skating, Sat, Mar 6?`;

  it.each([
    "Swap the black boots and the clogs",
    // Only one of them is in an outfit, whichever is said first.
    "Swap the clogs and the black boots",
    "Trade the black boots for the clogs",
    "Change the black boots to the clogs",
    "Take off the black boots and put on the clogs",
    "Put the clogs on and take the black boots off",
  ])("asks which outfit it is: %s", (text) => {
    expect(rows(text)).toEqual([WHICH]);
    for (const into of ["plan", "pack", "look"] as const) {
      expect(isTelling(text, into, all.around), into).toBe(true);
    }
  });

  it.each([
    "Switch the black boots and the clogs for skating",
    "For skating swap the black boots with the clogs",
    "Take off the black boots and put on the clogs for skating",
    "Take the black boots off, put the clogs on for skating",
  ])("changes the one that is named: %s", (text) => {
    expect(rows(text)).toEqual([RINK]);
    for (const into of ["plan", "pack", "look"] as const) {
      expect(rows(inFullFor(into, text)), into).toEqual([RINK]);
    }
  });

  it("asks what for where neither is in an outfit", () => {
    expect(rows("Swap the black dress and the clogs")).toEqual([
      "? Say what it is for, such as “to dinner on Friday”.",
    ]);
  });

  it.each([
    "Swap the museum and the spa",
    "Switch the boots to the tote",
    "Change dinner to the lodge",
    "Wear the red dress and drop the bags at the lodge",
  ])("is something else: %s", (text) => {
    expect(inPlainWords(text).turns).toEqual([]);
  });

  it("is one change where the model gives each half as an answer", async () => {
    const said = "wearing the clogs instead of the black boots for skating";
    const { rows } = await answered(said, {
      said,
      may: [
        { do: "take-off", what: "black boots", wornFor: "Skating" },
        { do: "wear", what: "clogs", wornFor: "Skating" },
      ],
    });
    expect(rows).toEqual([RINK]);
  });

  it("never has an answer without words", () => {
    for (const text of ["Take off the black boots", "Take off the beanie"]) {
      const { heard } = workOut(readTold(text, all.around), all);
      for (const { may } of heard) {
        for (const step of may) expect(answerFor(step, may)).toMatch(/\w/);
      }
    }
  });
});

describe("getting ready for a plan", () => {
  it("leaves that plan when it is", async () => {
    const said = "Get dressed for dinner at 5:30";
    const { rows } = await answered(said, {
      said,
      may: [{ do: "change", what: "Dinner at Doc Ponds", startsAt: "17:30" }],
    });
    expect(rows).toEqual(["Getting ready for dinner | Fri, Mar 5, 5:30 PM"]);
  });

  it("is on the day of what is worn there", async () => {
    const text =
      "Get dressed for skating, black dress, clogs and take a selfie";
    const [worn, selfie] = rows(text);
    expect(worn).toContain("for Skating");
    expect(selfie).toContain("Sat, Mar 6");
    const { rows: read } = await answered(
      text,
      {
        said: "wearing black dress, clogs for skating",
        may: [{ do: "wear", what: "black dress, clogs", wornFor: "Skating" }],
      },
      {
        said: "take a selfie",
        may: [{ do: "plan", what: "Selfie", day: "2027-03-05" }],
      },
    );
    expect(read[1]).toContain("Sat, Mar 6");
  });
});

describe("a comma before the day", () => {
  it.each([
    ["Pottery class, Saturday 10 am", "Pottery class | Sat, Mar 6, 10 AM"],
    ["Pottery class, Sunday, 2 pm", "Pottery class | Sun, Mar 7, 2 PM"],
    ["Pottery class, 2 pm, Sunday", "Pottery class | Sun, Mar 7, 2 PM"],
    ["Pottery class, Sunday at noon", "Pottery class | Sun, Mar 7, 12 PM"],
  ])("belongs to the plan: %s", (text, row) => {
    expect(rows(text)).toEqual([row]);
    expect(leavesDayOpen(text, all.around)).toBe(false);
  });

  it("belongs to each of several", () => {
    expect(rows("Pottery class, Sunday 10 am, karaoke, Sunday 8 pm")).toEqual([
      "Pottery class | Sun, Mar 7, 10 AM",
      "Karaoke | Sun, Mar 7, 8 PM",
    ]);
  });

  it("is not guessed where the hours come first", () => {
    const [first] = rows("Sunday 10 am, pottery class, noon, bingo");
    expect(first).toBe("Pottery class | Sun, Mar 7");
  });

  it("still asks where no day is said", () => {
    expect(leavesDayOpen("Pottery class, 10 am", all.around)).toBe(true);
  });
});

describe("on the page with outfits", () => {
  it.each([
    "Finish packing and drive home at 4",
    "Finish packing",
    "Get dressed for dinner at 5:30",
    "Meet Sam in the lobby at 6",
  ])("is no name for an outfit: %s", (text) => {
    expect(isTelling(text, "look", all.around)).toBe(true);
  });

  it.each([
    "Go dancing",
    "Dinner at 8",
    "Leave it to me",
    "Swap meet",
  ])("is a name for one: %s", (text) => {
    expect(isTelling(text, "look", all.around)).toBe(false);
  });
});
