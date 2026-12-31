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
    "I took the hair dryer back out, I need it tonight",
    "Took the hair dryer out again for tomorrow",
    "Don't pack the hair dryer, I'll need it later",
    "Not the hair dryer, I still use it",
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
    "Take the skis out for the afternoon",
    "Take the dog out, she needs it",
    "Not bringing the umbrella",
    "Leave the suitcase out for the morning",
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

  it("comes along whenever there is a use for it", async () => {
    for (const [text, said] of [
      ["the hair dryer can't go in yet", "the hair dryer can't go in yet"],
      ["hair dryer not yet", "hair dryer not yet"],
      ["we don't need the hair dryer until Sunday", ""],
      [
        "hair dryer stays with me, I'm using it tonight",
        "hair dryer stays with me",
      ],
      ["hair dryer isn't in, I'll need it tonight", "hair dryer isn't in"],
    ]) {
      for (const does of ["unpack", "leave-home"]) {
        const { rows } = await answered(text, {
          said: said || text,
          may: [{ do: does, what: "hair dryer" }],
        });
        expect(rows, `${text}, ${does}`).toEqual(OPEN);
      }
    }
  });

  it("stays at home where that is what is said", async () => {
    for (const text of [
      "I'm not bringing the hair dryer",
      "we won't need the hair dryer",
      "leave the hair dryer at home, I need it there",
      "not taking the hair dryer for the drive",
    ]) {
      for (const does of ["unpack", "leave-home"]) {
        const { rows } = await answered(text, {
          said: text,
          may: [{ do: does, what: "hair dryer" }],
        });
        if (does === "unpack" && text.includes("at home")) continue;
        expect(rows, `${text}, ${does}`).toEqual([
          "Hair dryer | Stays at home",
        ]);
      }
    }
  });

  it("may be a bag that things are kept in", () => {
    expect(rows("Leave the makeup bag out for the morning")).toEqual([
      "Makeup bag | To pack, for Ann",
    ]);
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

describe("all but one thing, said with a bar", () => {
  it.each([
    "Everything's packed bar the hair dryer",
    "Everything is packed, bar my hair dryer",
    "Everything bar the hair dryer is packed",
    "I'm done packing bar the hair dryer",
    "I've packed everything bar hair dryer",
    "All packed up bar the hair dryer",
    "Everything's packed. Bar the hair dryer",
    "Everything is packed barring the hair dryer",
  ])("ticks the rest and not that: %s", (text) => {
    const [first, ...others] = rows(text);
    expect(first).toMatch(/ \| Packed, without Hair dryer$/);
    expect(others).toEqual([]);
  });

  it("is what the model reads too, and she sees her own words", async () => {
    const text = "Everything's packed bar the hair dryer";
    const { plain, turns } = inPlainWords(text);
    expect(plain).toBe("Everything's packed except the hair dryer");
    expect(inHerWords([{ said: plain }], turns)).toEqual([{ said: text }]);
    const { rows: read } = await answered(
      text,
      {
        said: "everything's packed",
        may: [{ do: "packed", what: "everything" }],
      },
      { said: "the hair dryer", may: [{ do: "packed", what: "hair dryer" }] },
    );
    expect(read).toHaveLength(1);
    expect(read[0]).toMatch(/ \| Packed, without Hair dryer$/);
  });

  it.each([
    "Everything is packed bar tonight at 8",
    "We're all packed bar at 9 with Sam",
    "Done packing bar crawl on Saturday",
    "All packed bar and dinner Saturday",
    "Drinks at the hotel bar the night we get there",
    "Everything for the bar the kids like",
    "Pack the bar soap",
    "Tiki bar my treat Saturday",
  ])("is a bar otherwise: %s", (text) => {
    expect(inPlainWords(text).plain).not.toMatch(/except/i);
  });
});

describe("what is left out and was ticked before", () => {
  const OFF = "Night cream | Not packed";
  const ALL = /^(?!.*Night cream.*\| Packed).* \| Packed, without Night cream$/;

  it.each([
    "Everything is packed except the night cream",
    "Everything but the night cream is packed",
    "Everything is packed, only the night cream is still in the bathroom",
    "I'm done packing, just not the night cream",
    "Finish packing and leave the night cream out for the morning",
  ])("comes off again: %s", (text) => {
    const [first, ...others] = rows(text);
    expect(first).toMatch(ALL);
    expect(others).toEqual([OFF]);
  });

  it("comes off and has its to-do", () => {
    const text = "Everything is packed, I still need to find the night cream";
    const [first, ...others] = rows(text);
    expect(first).toMatch(ALL);
    expect(others).toEqual([OFF, "Find the night cream | To do"]);
  });

  it("comes off where all the rest is ticked as well", () => {
    const packed = things.map((one) => ({ ...one, packed: true }));
    const cream = thing("Night cream", { packed: true });
    const full = facts({ things: [...packed, cream] });
    const said = (text: string) => workOut(readTold(text, full.around), full);
    const { heard } = said("Everything is packed except the night cream");
    expect(heard.map(({ may }) => wordsFor(may[0], full.people))).toEqual([
      expect.objectContaining({ title: "Night cream", detail: "Not packed" }),
    ]);
    const open = { ...cream, packed: false };
    const but = facts({ things: [...packed, open] });
    const { rest } = workOut(
      readTold("Everything is packed except the night cream", but.around),
      but,
    );
    expect(rest.map(({ why }) => why)).toEqual([
      "Everything else is packed already.",
    ]);
  });

  it("stays ticked where it is only spoken of", () => {
    for (const text of [
      "Everything is packed and the night cream is in the tote",
      "Everything is packed, I'm wearing the swimsuit",
    ]) {
      expect(rows(text).join(), text).not.toContain("Not packed");
    }
  });

  it("isn't taken off somebody else's list", () => {
    const hat = thing("Sun hat", { person_id: "sam", packed: true });
    const both = facts({ things: [...things, hat] });
    const { heard } = workOut(
      readTold("Everything is packed except the sun hat", both.around),
      both,
    );
    expect(heard).toHaveLength(1);
  });

  it("comes off once, however the model answers", async () => {
    const all = { do: "packed", what: "everything" };
    const cream = { what: "night cream" };
    const text = "Everything is packed but leave the night cream out";
    const said = "Everything is packed";
    const but = "leave the night cream out";
    for (const items of [
      [
        {
          said: text,
          may: [{ ...all, what: "everything but the night cream" }],
        },
      ],
      [{ said, may: [all] }],
      [
        { said, may: [all] },
        { said: but, may: [] },
      ],
      [
        { said, may: [all] },
        { said: but, may: [{ ...cream, do: "unpack" }] },
      ],
      [
        { said, may: [all] },
        { said: but, may: [{ ...cream, do: "packed" }] },
      ],
      [
        { said, may: [all] },
        { said: but, may: [{ ...cream, do: "leave-home" }] },
      ],
    ]) {
      const { rows } = await answered(text, ...items);
      const [first, ...others] = rows;
      expect(first, JSON.stringify(items)).toMatch(ALL);
      expect(others, JSON.stringify(items)).toEqual([OFF]);
    }
  });
});

describe("a model that takes what stays out for packed", () => {
  const OFF = ["Night cream | Not packed"];

  it.each([
    "Leave the night cream out for the morning",
    "I still need the night cream in the morning",
    "I haven't packed the night cream yet",
    "The night cream isn't packed yet",
    "Night cream and hair dryer stay out until we go",
    "The night cream, I haven't packed it",
    "Leave the night cream out please, I'm still using it",
    "I haven't packed the hair dryer, the night cream and the clogs",
    "I packed the red scarf, the night cream isn't packed",
    "Don't pack the night cream yet still using it",
    "Don't pack the night cream yet I need it tonight",
    "Take the night cream back out, need it tonight",
    "Night cream not yet, I need it tonight",
  ])("doesn't tick it: %s", async (text) => {
    for (const does of ["packed", "pack"]) {
      for (const said of [text, "night cream"]) {
        const may = [{ do: does, what: "night cream" }];
        const { rows } = await answered(text, { said, may });
        expect(rows, `${does}, ${said}`).toEqual(expect.arrayContaining(OFF));
      }
    }
  });

  it("ticks nothing that wasn't ticked or isn't on the list", async () => {
    for (const what of ["hair dryer", "beach towel"]) {
      const text = `Leave the ${what} out for the morning`;
      const may = [{ do: "packed", what }];
      const { rows } = await answered(text, { said: text, may });
      expect(rows, what).toHaveLength(1);
      expect(rows[0], what).not.toMatch(/\| Packed/);
    }
  });

  it("still ticks what is packed", async () => {
    for (const text of [
      "I packed the red scarf, I need it in the morning",
      "I packed the red scarf but I haven't packed the night cream yet",
      "I haven't packed the night cream yet, but the red scarf is packed",
      "I haven't packed the red scarf, no wait, I did pack it",
      "I packed the red scarf, the night cream isn't packed",
      "I packed the red scarf and left the night cream out",
      "Don't leave the red scarf out, I packed it",
    ]) {
      const may = [{ do: "packed", what: "red scarf" }];
      const { rows } = await answered(text, { said: text, may });
      expect(rows[0], text).toBe("Red scarf | Packed");
    }
  });
});

describe("what stays out, told in one breath with something else", () => {
  const SCARF = "Red scarf | Packed";
  const OUT = "Night cream | Not packed";

  it.each([
    "I packed the red scarf keep the night cream out for tonight",
    "I packed the red scarf and leave the night cream out until we go",
    "I packed the red scarf leave out the night cream for the morning",
    "I packed the red scarf I still need the night cream in the morning",
    "I packed the red scarf but leave the night cream out I need it later",
  ])("keeps both: %s", async (text) => {
    expect(rows(text)).toEqual([SCARF, OUT]);
    const { sent } = await answered(text, { said: text, may: [] });
    const asked = JSON.stringify(sent);
    expect(asked).toMatch(/packed (?:the|my) red scarf/i);
    expect(asked).toMatch(/I haven't packed (?:the )?night cream yet/);
    expect(asked).not.toMatch(/haven't packed [^.]*red scarf/);
  });

  const MIXED = [
    "I packed the red scarf but the night cream stays out",
    "I packed the red scarf and the night cream stays out",
    "I packed the red scarf the night cream stays out until we leave",
    "Packed my red scarf night cream stays out for tonight",
    "The red scarf is in and the night cream stays out",
    "I packed the clogs and the red scarf and the night cream stays out",
    "I packed the clogs, the red scarf and the night cream out for tonight",
  ];

  it.each(MIXED)("sends it as she said it: %s", async (text) => {
    expect(inPlainWords(text)).toEqual({ plain: text, turns: [] });
    // Whatever the model makes of it, the red scarf is in and the other isn't.
    for (const does of ["packed", "pack", "leave-home", "unpack"]) {
      const { rows } = await answered(
        text,
        { said: "red scarf", may: [{ do: "packed", what: "red scarf" }] },
        { said: "night cream", may: [{ do: does, what: "night cream" }] },
      );
      expect(rows, does).toEqual(expect.arrayContaining([SCARF, OUT]));
      expect(rows.join(), does).not.toMatch(/Night cream \| (?!Not packed)/);
    }
  });

  it("leaves at home what she says not to pack", async () => {
    const text = "Don't pack the umbrella";
    const may = [{ do: "leave-home", what: "umbrella" }];
    const { rows } = await answered(text, { said: text, may });
    expect(rows).toEqual(["Umbrella | Stays at home"]);
  });

  it.each(MIXED)("ticks nothing without a model: %s", (text) => {
    expect(rows(text).join()).not.toMatch(/\| Packed/);
  });

  it.each([
    "Add",
    "Also add",
    "Please grab",
    "Borrow",
    "I want",
    "Charge",
    "Look for",
  ])("never takes what comes before for the thing: %s", (asks) => {
    for (const its of ["the umbrella", "umbrella", "my umbrella"]) {
      for (const and of [" and ", " but ", ", ", " and then ", " "]) {
        const text = `${asks} ${its}${and}the hair dryer stays out until we go`;
        expect(inPlainWords(text).plain, text).toBe(text);
      }
    }
  });

  it("keeps what is told behind it", () => {
    for (const text of [
      "The hair dryer stays out until we leave add the umbrella",
      "Leave the hair dryer out I need it tonight pack the umbrella",
      "Keep the hair dryer out until we leave brunch at 11",
      "The hair dryer stays out I need it tonight and brunch at 11",
      "Leave out the hair dryer and add umbrellas",
      "The hair dryer stays out until we saw the lake walked all around it came home had a nap",
    ]) {
      expect(inPlainWords(text).plain, text).toBe(text);
    }
    expect(
      inPlainWords("The hair dryer stays out until we leave at 8").plain,
    ).toBe("I haven't packed The hair dryer yet");
    expect(
      rows("The night cream stays out until we go and the umbrella is packed"),
    ).toEqual([OUT, "Umbrella | Packed"]);
    expect(
      rows("Leave the night cream out and the hair dryer stays out")[0],
    ).toBe(OUT);
  });

  it("never drops a plan that is told behind the reason", () => {
    for (const ways of [
      "The hair dryer stays out",
      "Leave the hair dryer out",
      "Don't pack the hair dryer yet",
      "Not the hair dryer",
      "Finish packing and leave the hair dryer out",
    ]) {
      for (const why of [
        " I need it tomorrow",
        " until we leave",
        " until we leave at 8",
        " because I still use it",
      ]) {
        for (const plan of [
          "brunch at eleven",
          "yoga Saturday",
          "Saturday morning yoga",
          "the concert is Friday",
          "karaoke tonight",
          "we have a massage",
          "lunch with Nana",
        ]) {
          const text = `${ways}${why} ${plan}`;
          expect(inPlainWords(text).plain, text).toContain(plan);
        }
      }
    }
  });

  it("ticks nothing left out, where all is packed and a plan follows", async () => {
    for (const packs of ["Finish packing", "Done packing"]) {
      const text = `${packs} and leave the night cream out until we go yoga Saturday`;
      for (const what of ["everything", "everything, night cream"]) {
        const may = [{ do: "packed", what }];
        const { rows } = await answered(text, { said: text, may });
        expect(rows.join(), what).not.toMatch(/Night cream \| Packed/);
        expect(rows, what).toContain(OUT);
      }
    }
  });

  it("keeps a plan and what is worn before it", () => {
    expect(
      rows("Wear the clogs for skating keep the night cream out for tonight"),
    ).toEqual([expect.stringContaining("Clogs | "), OUT]);
    const text = "Yoga on Saturday the night cream stays out until we go";
    expect(inPlainWords(text).plain).toBe(text);
  });

  it("leaves words alone that it can't tell apart", () => {
    for (const text of [
      "The red scarf is in the night cream stays out until we leave",
      "Pack the red scarf and then the night cream last",
      "Leave for dinner at 7 with the night cream out",
      "Don't leave the night cream out",
    ]) {
      expect(inPlainWords(text).plain, text).toBe(text);
    }
  });

  it("is still one thing where only its name is long", () => {
    for (const name of ["my ski socks", "black leather boots", "hair dryer"]) {
      const text = `${name} stay out for tonight`;
      expect(inPlainWords(text).plain).toBe(`I haven't packed ${name} yet`);
    }
  });

  it("never takes one thing to finish for all of it", () => {
    for (const text of [
      "Finish packing the red scarf and the night cream stays out",
      "Done packing the red scarf, night cream stays out",
    ]) {
      expect(rows(text).join(), text).not.toContain("without");
    }
  });

  it("tells them apart where the model names both at once", async () => {
    const text = "I packed the red scarf and the night cream stays out";
    for (const does of ["packed", "pack"]) {
      const may = [{ do: does, what: "red scarf, night cream" }];
      const { rows: shownRows } = await answered(text, { said: text, may });
      expect(shownRows, does).toContain(OUT);
      if (does === "packed") expect(shownRows).toContain(SCARF);
    }
    const both = "Leave the night cream and the hair dryer out for tonight";
    for (const does of ["packed", "pack"]) {
      const may = [{ do: does, what: "night cream, hair dryer" }];
      const { rows: shownRows } = await answered(both, { said: both, may });
      expect(shownRows, does).toContain(OUT);
      expect(shownRows.join(), does).not.toMatch(/\| Packed/);
    }
  });
});

describe("what is packed but for something", () => {
  it("isn't in, and still comes along", () => {
    expect(rows("I packed the red scarf but not the night cream")).toEqual([
      "Red scarf | Packed",
      "Night cream | Not packed",
    ]);
    expect(
      rows("Packed the red scarf but not the umbrella or the hair dryer"),
    ).toEqual([
      "Red scarf | Packed",
      "? On your list, not packed yet: Umbrella, Hair dryer.",
    ]);
  });

  it("stays at home where it is still to be packed", () => {
    expect(rows("Pack the red scarf but not the umbrella")).toContain(
      "Umbrella | Stays at home",
    );
  });

  it("knows who stays out and who leaves at eight", () => {
    for (const text of [
      "Finish packing, the night cream stays out until we go",
      "Done packing, night cream and hair dryer stay out",
    ]) {
      expect(rows(text)[1], text).toBe("Night cream | Not packed");
    }
    expect(
      rows("Everything is packed, leave at 8 with the night cream").join(),
    ).not.toContain("Night cream | Not packed");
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
