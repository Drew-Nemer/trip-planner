import { MockLanguageModelV4 } from "ai/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readByModel, waitFor } from "./by-model";
import { facts } from "./test-trip";
import { answerFor, wordsFor } from "./words";
import { workOut } from "./work-out";

vi.mock("server-only", () => ({}));
afterEach(() => vi.restoreAllMocks());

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

/** Stands in for the model, with this for an answer. Nothing is sent. */
const answering = (answer: unknown) =>
  new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text: JSON.stringify(answer) }],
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

const item = (said: string, ...may: object[]) => ({
  said,
  isQuestion: false,
  may: may.map((one) => ({ ...NOTHING, ...one })),
});

async function rowsFor(text: string, ...items: object[]) {
  const all = facts();
  const meant = await readByModel(text, all, answering({ items }));
  const { heard, rest } = workOut(meant ?? [], all);
  return [
    ...heard.map(({ may }) =>
      may
        .map((step) => {
          const { title, was, detail, note } = wordsFor(step, all.people);
          const words = [title, was && `was ${was}`, detail]
            .filter(Boolean)
            .join(", ");
          return note ? `${words} (${note})` : words;
        })
        .join(" | "),
    ),
    ...rest.map(({ said, why }) => `? ${why ?? said}`),
  ];
}

describe("what a model reads", () => {
  it("becomes the same rows as what the rules read", async () => {
    expect(
      await rowsFor(
        "massage at three on saturday, drinks sunday night, spa to sunday at 2",
        item("massage at three on saturday", {
          do: "plan",
          what: "Massage",
          day: "2027-03-06",
          startsAt: "15:00",
        }),
        item("drinks sunday night", {
          do: "plan",
          what: "Drinks",
          day: "2027-03-07",
          part: "evening",
        }),
        item("spa to sunday at 2", {
          do: "change",
          what: "Spa",
          day: "2027-03-07",
          startsAt: "14:00",
        }),
      ),
    ).toMatchInlineSnapshot(`
      [
        "Massage, Sat, Mar 6, 3 PM",
        "Drinks, Sun, Mar 7, Evening",
        "Spa, was Sat, Mar 6, 10 AM, Sun, Mar 7, 2 PM",
      ]
    `);
  });

  it("takes things, bags and to-dos", async () => {
    expect(
      await rowsFor(
        "the umbrella is in, put the red dress in the carry-on, wool hat stays home, call the vet",
        item("the umbrella is in", { do: "packed", what: "umbrella" }),
        item("red dress in the carry-on", {
          do: "pack",
          what: "red dress",
          bag: "carry-on",
        }),
        item("wool hat stays home", { do: "leave-home", what: "wool hat" }),
        item("call the vet", { do: "todo", what: "Call the vet" }),
      ),
    ).toMatchInlineSnapshot(`
      [
        "Umbrella, Packed",
        "Red dress, Goes in Carry-on",
        "Wool hat, Stays at home",
        "Call the vet, To do",
      ]
    `);
  });

  it("takes what is worn, and how a piece looks", async () => {
    expect(
      await rowsFor(
        "red dress and gold heels to dinner saturday, make the dress velvet, sam wears a blue suit to the spa",
        item("red dress and gold heels to dinner saturday", {
          do: "wear",
          what: "red dress, gold heels",
          wornFor: "Dinner",
          day: "2027-03-06",
        }),
        item("make the dress velvet", {
          do: "restyle",
          what: "red dress",
          newName: "velvet",
        }),
        item("sam wears a blue suit to the spa", {
          do: "wear",
          what: "blue suit",
          wornFor: "Spa",
          wearer: "Sam",
        }),
      ),
    ).toMatchInlineSnapshot(`
      [
        "Red dress and Gold heels, Ann’s new outfit for Dinner, Sat, Mar 6 (New on the packing list: Gold heels)",
        "Red velvet dress, was Red dress, Looks like this from now on",
        "Blue suit jacket and Blue suit trousers, Sam’s new outfit for Spa, Sat, Mar 6 (New on the packing list: Blue suit jacket and Blue suit trousers)",
      ]
    `);
  });

  it("keeps one plan of two when the first hour was taken back", async () => {
    const museum = (startsAt: string) =>
      item("museum", {
        do: "plan",
        what: "Museum",
        day: "2027-03-06",
        startsAt,
      });
    const both = [museum("10:00"), museum("11:00")];
    expect(
      await rowsFor(
        "museum saturday at ten, wait no make that eleven",
        ...both,
      ),
    ).toEqual(["Museum, Sat, Mar 6, 11 AM"]);
    expect(
      await rowsFor("museum saturday at ten and again at eleven", ...both),
    ).toHaveLength(2);
  });

  it("makes two plans of two things that were both said", async () => {
    const both = (said: string) =>
      item(
        said,
        { do: "plan", what: "Bowling", day: "2027-03-06" },
        { do: "plan", what: "Burgers", day: "2027-03-06" },
      );
    const together = "go bowling and get burgers on saturday";
    expect(await rowsFor(together, both(together))).toEqual([
      "Bowling, Sat, Mar 6",
      "Burgers, Sat, Mar 6",
    ]);
    // One of them, and only she knows which.
    const either = "bowling or burgers on saturday";
    expect(await rowsFor(either, both(either))).toEqual([
      "Bowling, Sat, Mar 6 | Burgers, Sat, Mar 6",
    ]);
  });

  it("asks nothing when both answers come to the same", async () => {
    const yoga = { do: "plan", what: "Yoga", day: "2027-03-06" };
    expect(
      await rowsFor("yoga saturday", item("yoga saturday", yoga, yoga)),
    ).toEqual(["Yoga, Sat, Mar 6"]);
  });

  it("takes anything with a last day for somewhere to stay", async () => {
    const said = "staying at the marlowe friday to sunday";
    expect(
      await rowsFor(
        said,
        item(said, {
          do: "plan",
          what: "The Marlowe",
          day: "2027-03-05",
          lastDay: "2027-03-07",
        }),
      ),
    ).toEqual(["The Marlowe, Fri, Mar 5, to Sun, Mar 7"]);
  });

  it("asks which day when the model only thinks it knows", async () => {
    const all = facts();
    const day = "2027-03-05";
    const meant = await readByModel(
      "friday ferry at noon get to the cottage coffee at 8",
      all,
      answering({
        items: [
          item("friday ferry at noon", {
            do: "plan",
            what: "Ferry",
            day,
            startsAt: "12:00",
          }),
          item("get to the cottage", { do: "plan", what: "Pine Cottage", day }),
          item("coffee at 8", {
            do: "plan",
            what: "Coffee",
            day,
            startsAt: "08:00",
          }),
        ],
      }),
    );
    const { heard } = workOut(meant ?? [], all);
    expect(
      heard.map(({ may }) => may.map((one) => answerFor(one, may))),
    ).toEqual([["Add another"], ["Add another"], ["Saturday", "Friday"]]);
  });

  it("leaves out what was never said", async () => {
    expect(
      await rowsFor(
        "massage on saturday, yoga on sunday",
        item("yoga on sunday", {
          do: "plan",
          what: "Yoga",
          day: "2027-03-07",
        }),
        item("massage on saturday", {
          do: "plan",
          what: "Helicopter tour",
          day: "2027-03-06",
        }),
      ),
    ).toEqual(["Yoga, Sun, Mar 7", "? massage on saturday"]);
  });

  it("gives way to the rules when nothing in the answer is hers", async () => {
    const madeUp = item("massage on saturday", {
      do: "plan",
      what: "Helicopter tour",
      day: "2027-03-06",
    });
    const read = (text: string, ...items: object[]) =>
      readByModel(text, facts(), answering({ items }));
    expect(await read("massage on saturday", madeUp)).toBeNull();
    expect(await read("massage at 3")).toBeNull();
    // Nothing was told, so there is nothing to read.
    expect(await read("that's all for now, thanks")).not.toBeNull();
  });

  it("takes home what is bought there", async () => {
    const buys = (do_: string, what: string) => ({ do: do_, what });
    const said = "I'm going to buy a cuckoo clock";
    for (const one of [
      buys("plan", "Buy a cuckoo clock"),
      buys("pack", "cuckoo clock"),
      buys("todo", "Buy a cuckoo clock"),
    ]) {
      expect(await rowsFor(said, item(said, one))).toEqual([
        "Cuckoo clock, To take home, for Ann",
      ]);
    }
  });
});

describe("a coach of which only the arrival is said", () => {
  it("never leaves at that hour, whichever way the model hands it over", async () => {
    const said = "coach arrives saturday at 3:25pm";
    for (const over of [
      { what: "Coach", note: "Arrives at 3:25 PM" },
      { what: "Coach to arrivals", startsAt: "15:25" },
      { what: "Coach", endsAt: "15:25" },
    ]) {
      expect(
        await rowsFor(
          said,
          item(said, { do: "plan", day: "2027-03-06", ...over }),
        ),
      ).toEqual(["Coach, Sat, Mar 6, Afternoon (Arrives at 3:25 PM)"]);
    }
  });

  it("keeps its hour, in whatever words it was said", async () => {
    for (const said of [
      "our flight lands at 11:20 am on saturday",
      "the flight touches down saturday at 11:20 am",
      "our flight is due in at 11:20 am saturday",
      "saturday the flight gets back at 11:20 am",
    ]) {
      for (const over of [
        { note: "Arrives at 11:20 AM" },
        { startsAt: "11:20" },
        { endsAt: "11:20" },
        {},
      ]) {
        const read = { do: "plan", what: "Flight", day: "2027-03-06", ...over };
        expect(await rowsFor(said, item(said, read)), said).toEqual([
          "Flight, Sat, Mar 6, Morning (Arrives at 11:20 AM)",
        ]);
      }
    }
  });

  it("is of a flight, where they only said that they land", async () => {
    for (const said of [
      "we land at 11:20 am on saturday",
      "saturday we touch down at 11:20 am",
      "landing at 11:20 am saturday",
    ]) {
      const read = { do: "plan", what: "Flight", day: "2027-03-06" };
      const note = "Arrives at 11:20 AM";
      expect(await rowsFor(said, item(said, { ...read, note })), said).toEqual([
        "Flight, Sat, Mar 6, Morning (Arrives at 11:20 AM)",
      ]);
    }
  });

  it("keeps when a ride leaves that waits for the landing", async () => {
    const said = "once we land the taxi to Pine Lodge at 1:30 pm saturday";
    const read = { do: "plan", what: "Taxi to Pine Lodge", day: "2027-03-06" };
    const [row] = await rowsFor(
      said,
      item(said, { ...read, startsAt: "13:30" }),
    );
    expect(row).toContain("Sat, Mar 6, 1:30 PM");
    expect(row).not.toContain("Arrives");
  });

  it("keeps it beside what else was said of it", async () => {
    const said = "our flight lands at 11:20 am saturday, June picks us up";
    const read = { do: "plan", what: "Flight", day: "2027-03-06" };
    const [row] = await rowsFor(
      said,
      item(said, { ...read, note: "Arrives at 11:20 AM" }),
    );
    expect(row).toContain("Arrives at 11:20 AM");
    expect(row).toContain("June picks us up");
  });
});

describe("an arrival that the model makes something else of", () => {
  const FRIDAY = "2027-03-05";
  const plan = (what: string, over: object = {}) => ({
    do: "plan",
    what,
    day: FRIDAY,
    ...over,
  });
  const LANDS = "Flight, Fri, Mar 5, Afternoon (Arrives at 1:05 PM)";
  const TAXI = "Taxi, Fri, Mar 5, 1:30 PM";

  it("is still to come, and no news that they are there", async () => {
    for (const [said, what, row] of [
      ["We land at 1:05 PM on Friday", "", LANDS],
      ["Our flight lands at 1:05 PM on Friday", "Flight", LANDS],
      ["Friday at 1:05 PM we land", "", LANDS],
      ["We land Friday at 1:05 in the afternoon", "Land", LANDS],
      [
        "The bus rolls in at 1:05 PM on Friday",
        "",
        "Bus, Fri, Mar 5, Afternoon (Arrives at 1:05 PM)",
      ],
    ]) {
      for (const over of [{}, { day: FRIDAY, startsAt: "13:05" }]) {
        const read = { do: "arrived", what, ...over };
        expect(await rowsFor(said, item(said, read)), said).toEqual([row]);
      }
    }
  });

  it("stays news where they say that they are there", async () => {
    for (const said of [
      "we're here",
      "we're landing now",
      "we landed at 11",
      "we'll be there soon",
      "we land in about 20 minutes",
      "we'll be there in about 2 hours",
    ]) {
      const read = { do: "arrived", what: "" };
      expect(await rowsFor(said, item(said, read)), said).toEqual([
        "? Nothing on your plan is due about now.",
      ]);
    }
  });

  it("is called after the ride, and never leaves at that hour", async () => {
    const said = "We land at 1:05 PM on Friday";
    for (const what of ["Land", "Landing", "Arrive at airport", "Plane"]) {
      for (const over of [{ startsAt: "13:05" }, { endsAt: "13:05" }, {}]) {
        const row = await rowsFor(said, item(said, plan(what, over)));
        expect(row, what).toEqual([LANDS]);
      }
    }
    const home = "Coach gets home Friday at 1:05 PM";
    const [row] = await rowsFor(
      home,
      item(home, plan("Travel home", { startsAt: "13:05" })),
    );
    expect(row).toContain("Travel home, Fri, Mar 5, Afternoon (Arrives at");
  });

  it("is not lost beside the ride that is told after it", async () => {
    const first = "Friday we land at 1:05 PM";
    const second = "take the taxi at 1:30";
    const said = `${first} and ${second}`;
    const taxi = plan("Taxi", { startsAt: "13:30" });
    const noted = plan("Taxi", { startsAt: "13:30", note: "Land at 1:05 PM" });
    for (const items of [
      [item(second, taxi)],
      [item(first), item(second, taxi)],
      [item(first, plan("Arrival")), item(second, taxi)],
      [item(first, { do: "arrived", what: "" }), item(second, taxi)],
      [item(said, taxi)],
      [item(said, noted)],
      [item(said, plan("Flight", { endsAt: "13:05" }), taxi)],
    ]) {
      expect(await rowsFor(said, ...items)).toEqual([LANDS, TAXI]);
    }
  });

  it("takes the half of the day from what comes after it", async () => {
    expect(
      await rowsFor(
        "Friday we land at 1:05 and take the taxi at 1:30",
        item("take the taxi at 1:30", plan("Taxi", { startsAt: "13:30" })),
      ),
    ).toEqual([LANDS, TAXI]);
  });

  it("is there once, and only where it is theirs", async () => {
    const taxi = item("the taxi at 1:30", plan("Taxi", { startsAt: "13:30" }));
    const flight = item("Friday we land at 1:05 PM", plan("Flight"));
    expect(
      await rowsFor(
        "Friday we land at noon, no wait, 1:05 PM and take the taxi at 1:30",
        item("Friday we land at 1:05 PM", plan("Flight", { endsAt: "13:05" })),
        taxi,
      ),
    ).toEqual([LANDS, TAXI]);
    expect(
      await rowsFor(
        "Friday we land at 1:05 PM then the taxi at 1:30",
        flight,
        taxi,
      ),
    ).toEqual([LANDS, TAXI]);
    const june =
      "June's flight lands at 1:05 PM Friday and the taxi is at 1:30";
    const rows = await rowsFor(june, taxi);
    expect(rows.join()).not.toContain("Arrives");
    const once = "Once we land at 1:05 PM Friday take the taxi at 1:30 PM";
    expect(
      await rowsFor(once, item(once, plan("Taxi", { startsAt: "13:30" }))),
    ).toHaveLength(1);
  });

  it("is one journey to the place that they get to", async () => {
    const rows = {
      Flight: "Flight to Dorset, Fri, Mar 5, Morning (Arrives at 10:40 AM)",
      Coach: "Coach to Dorset, Fri, Mar 5, Morning (Arrives at 10:40 AM)",
    };
    for (const [said, row] of [
      ["We land in Dorset Friday at 10:40", rows.Flight],
      ["Our flight lands in Dorset Friday at 10:40 AM", rows.Flight],
      ["We touch down in Dorset at 10:40 on Friday", rows.Flight],
      ["The coach gets to Dorset Friday at 10:40 AM", rows.Coach],
    ]) {
      for (const read of [
        { do: "arrived", what: "Dorset" },
        { do: "arrived", what: "Dorset", day: FRIDAY, startsAt: "10:40" },
        plan("Dorset"),
        plan("Dorset", { startsAt: "10:40" }),
      ]) {
        expect(await rowsFor(said, item(said, read)), said).toEqual([row]);
      }
    }
  });

  it("has its hour without AM or PM too, and at noon", async () => {
    for (const [said, detail] of [
      ["We land Friday at 10:40", "Morning (Arrives at 10:40 AM)"],
      ["We land Friday at 1:05", "Afternoon (Arrives at 1:05 PM)"],
      ["Friday we land at noon", "Afternoon (Arrives at 12 PM)"],
    ]) {
      for (const read of [{ do: "arrived", what: "" }, plan("Flight")]) {
        const rows = await rowsFor(said, item(said, read));
        expect(rows, said).toEqual([`Flight, Fri, Mar 5, ${detail}`]);
      }
    }
    // The taxi after it says which half of the day it is.
    const first = "Friday we land at 8:30";
    const second = "take the taxi at 9 PM";
    const [flight] = await rowsFor(
      `${first} and ${second}`,
      item(first, { do: "arrived", what: "" }),
      item(second, plan("Taxi", { startsAt: "21:00" })),
    );
    expect(flight).toContain("Arrives at 8:30 PM");
  });

  it("is kept where no ride was named", async () => {
    const bowling = "bowling at 7 PM";
    for (const first of [
      "We get in at 4 PM Friday",
      "We get there Friday at 4 PM",
      "We'll be there Friday at 4 PM",
    ]) {
      const rows = await rowsFor(
        `${first} and ${bowling}`,
        item(first, { do: "arrived", what: "" }),
        item(bowling, plan("Bowling", { startsAt: "19:00" })),
      );
      expect(rows, first).toEqual([
        "Arrive, Fri, Mar 5, Afternoon (Arrives at 4 PM)",
        "Bowling, Fri, Mar 5, 7 PM",
      ]);
    }
    const lodge = "We get to Maple House Friday at 4 PM";
    const [row] = await rowsFor(
      lodge,
      item(lodge, { do: "arrived", what: "Maple House" }),
    );
    expect(row).toMatch(/^Maple House, Fri, Mar 5.*4 PM/);
    const theirs = "They'll be there Friday at 4 PM";
    const others = await rowsFor(
      `${theirs} and ${bowling}`,
      item(theirs, { do: "arrived", what: "" }),
      item(bowling, plan("Bowling", { startsAt: "19:00" })),
    );
    expect(others.join()).not.toContain("Arrive,");
  });

  it("is no plan of theirs where somebody else arrives", async () => {
    const lunch = plan("Lunch", { startsAt: "16:00" });
    const LUNCH = "Lunch, Fri, Mar 5, 4 PM";
    const first = "She lands at 3 PM Friday";
    const second = "lunch is at 4 PM";
    const said = `${first} and ${second}`;
    for (const items of [
      [item(first), item(second, lunch)],
      [item(first, { do: "arrived", what: "" }), item(second, lunch)],
      [item(second, lunch)],
    ]) {
      const rows = await rowsFor(said, ...items);
      expect(rows).toContain(LUNCH);
      expect(rows.join()).toMatch(/\? She lands at 3 PM/);
      expect(rows).toHaveLength(2);
    }
    const noted = plan("Lunch", { startsAt: "16:00", note: "She lands at 3" });
    expect(await rowsFor(said, item(said, noted))).toHaveLength(1);
    const pickup = "Pick up June from the airport at 3:30 PM Friday";
    for (const hers of [
      "her flight lands at 3 PM",
      "the flight lands at 3 PM",
    ]) {
      const rows = await rowsFor(
        `${pickup} ${hers}`,
        item(pickup, plan("Pick up June", { startsAt: "15:30", note: hers })),
      );
      expect(rows, hers).toHaveLength(1);
    }
  });

  it("keeps the name of who arrives", async () => {
    for (const [said, what] of [
      ["The kids land at 4 PM Friday", "Kids landing"],
      ["The kids land at 4 PM Friday", "Kids land"],
      ["June lands at 4 PM Friday", "June lands"],
    ]) {
      const read = plan(what, { startsAt: "16:00" });
      const [row] = await rowsFor(said, item(said, read));
      expect(row, what).toContain(what);
    }
  });

  it("is no plan where it is only the reason for another", async () => {
    const snacks = "Pack snacks because the train gets in at 9 PM Friday";
    expect(
      await rowsFor(snacks, item(snacks, { do: "pack", what: "Snacks" })),
    ).toHaveLength(1);
    const lunch =
      "If the flight lands at 1:05 PM Friday we can get lunch at 2 PM";
    expect(
      await rowsFor(lunch, item(lunch, plan("Lunch", { startsAt: "14:00" }))),
    ).toHaveLength(1);
  });

  it("is at the hour that it is after all", async () => {
    for (const [said, row] of [
      [
        "We land at 1 PM no wait 2 PM on Friday",
        "Flight, Fri, Mar 5, Afternoon (Arrives at 2 PM)",
      ],
      [
        "We land Friday at 1 PM, sorry, at 2 PM",
        "Flight, Fri, Mar 5, Afternoon (Arrives at 2 PM)",
      ],
    ]) {
      for (const read of [
        plan("Land", { startsAt: "14:00" }),
        plan("Flight", { endsAt: "14:00" }),
        { do: "arrived", what: "" },
        { do: "arrived", what: "", day: FRIDAY, startsAt: "14:00" },
      ]) {
        expect(await rowsFor(said, item(said, read)), said).toEqual([row]);
      }
    }
  });

  it("is at none of two hours, unless it is plain which", async () => {
    const bowling = plan("Bowling", { startsAt: "19:00" });
    const BOWLING = "Bowling, Fri, Mar 5, 7 PM";
    for (const [first, second] of [
      ["We land at 1 PM I meant 2 PM Friday", "and bowling is at 7 PM"],
      ["We land at 1 PM or rather 2 PM", "Friday bowling at 7 PM"],
      ["We land at 1 PM Friday oh it's 2 PM", "and bowling at 7 PM"],
      ["Our flight lands at 1 PM hold on 2 PM Friday", "then bowling at 7 PM"],
      ["We land at 1 PM Friday, correction, 2 PM", "then bowling at 7 PM"],
      ["We land at 1 PM whoops 2 PM Friday", "and bowling at 7 PM"],
    ]) {
      const said = `${first} ${second}`;
      const after = item(second, bowling);
      // The model said which: that is the one.
      for (const read of [
        plan("Land", { startsAt: "14:00" }),
        plan("Flight", { endsAt: "14:00" }),
        plan("Flight", { note: "Arrives at 2:00 PM" }),
        { do: "arrived", what: "", day: FRIDAY, startsAt: "14:00" },
      ]) {
        const rows = await rowsFor(said, item(first, read), after);
        expect(rows, said).toHaveLength(2);
        expect(rows[0]).toMatch(
          /^Flight, Fri, Mar 5, Afternoon \(Arrives at 2/,
        );
        expect(rows[1]).toBe(BOWLING);
      }
      // It didn't: then she sees her words.
      for (const items of [
        [item(first), after],
        [item(first, { do: "arrived", what: "" }), after],
        [after],
      ]) {
        const rows = await rowsFor(said, ...items);
        expect(rows, said).toHaveLength(2);
        expect(rows).toContain(BOWLING);
        expect(rows.join("\n")).toMatch(/^\? .*1 PM.*2 PM/m);
      }
      const [flight] = await rowsFor(said, item(first, plan("Flight")), after);
      expect(flight).toMatch(/^Flight, Fri, Mar 5(?!.*Arrives)/);
    }
  });

  it("isn't guessed either where nothing else was told", async () => {
    for (const said of [
      "We land at 1 PM I meant 2 PM Friday",
      "We land at 1:05 or 1:15 on Friday",
    ]) {
      for (const items of [
        [item(said)],
        [item(said, { do: "arrived", what: "" })],
      ]) {
        expect(await rowsFor(said, ...items)).toEqual([`? ${said}`]);
      }
    }
  });

  it("is on the day that it was said on, whatever comes after it", async () => {
    const SATURDAY = "2027-03-06";
    const first = "Saturday we land at 1:05 PM";
    const taxi = plan("Taxi", { startsAt: "13:30", day: SATURDAY });
    for (const second of [
      "take the taxi at 1:30",
      "at 1:30 we take the taxi",
    ]) {
      for (const said of [first, "we land at 1:05 PM"]) {
        for (const read of [
          { do: "arrived", what: "" },
          plan("Flight", { day: SATURDAY }),
        ]) {
          const rows = await rowsFor(
            `${first} and ${second}`,
            item(said, read),
            item(second, taxi),
          );
          expect(rows, said).toEqual([
            "Flight, Sat, Mar 6, Afternoon (Arrives at 1:05 PM)",
            "Taxi, Sat, Mar 6, 1:30 PM",
          ]);
        }
      }
    }
  });

  it("has a day from its own sentence, and from no other", async () => {
    const SATURDAY = "2027-03-06";
    const land = item("We land at 3 PM", { do: "arrived", what: "" });
    const bowling = plan("Bowling", { startsAt: "19:00", day: SATURDAY });
    for (const [said, second, day] of [
      [
        "We land at 3 PM and bowling is at 7 Saturday",
        "bowling is at 7",
        "Sat",
      ],
      [
        "We land at 3 PM. Saturday bowling at 7",
        "Saturday bowling at 7",
        "Fri",
      ],
      [
        "Friday we pack and Saturday we land at 3 PM and bowling is at 7",
        "bowling is at 7",
        "Sat",
      ],
    ]) {
      const rows = await rowsFor(said, land, item(second, bowling));
      expect(rows[0], said).toMatch(new RegExp(`^Flight, ${day}, `));
    }
  });

  it("keeps the half of the day that the model gave", async () => {
    const first = "Friday we land at 8:30";
    const second = "take the taxi at 9 PM";
    const [flight] = await rowsFor(
      `${first} and ${second}`,
      item(first, { do: "arrived", what: "", startsAt: "08:30" }),
      item(second, plan("Taxi", { startsAt: "21:00" })),
    );
    expect(flight).toContain("Arrives at 8:30 AM");
  });

  it("is in the half of the day that they say", async () => {
    for (const [said, row] of [
      ["We land Friday evening at 8", "Evening (Arrives at 8 PM)"],
      ["We land at 11 at night on Friday", "Evening (Arrives at 11 PM)"],
      ["Friday night we land around 9", "Evening (Arrives at 9 PM)"],
      ["We land Friday morning at 5", "Morning (Arrives at 5 AM)"],
      [
        "Friday our morning flight lands at 1:05",
        "Afternoon (Arrives at 1:05 PM)",
      ],
      ["Friday the evening train gets in at 8", "Evening (Arrives at 8 PM)"],
    ]) {
      for (const read of [{ do: "arrived", what: "" }, plan("Flight")]) {
        if (said.includes("train") && read.do === "plan") continue;
        const rows = await rowsFor(said, item(said, read));
        expect(rows, said).toHaveLength(1);
        expect(rows[0], said).toContain(row);
      }
    }
  });

  it("says midnight as they did, which is of two days", async () => {
    const said = "We land Friday at midnight";
    for (const read of [{ do: "arrived", what: "" }, plan("Flight")]) {
      const [row] = await rowsFor(said, item(said, read));
      expect(row).toMatch(/^Flight, Fri, Mar 5 \(Arrives at midnight/);
    }
  });

  it("is the same journey where the place is told after its hour", async () => {
    const first = "The coach leaves at 9 AM Friday";
    const second = "gets to Dorset at noon";
    const coach = item(first, plan("Coach", { startsAt: "09:00" }));
    for (const items of [
      [coach],
      [coach, item(second, { do: "arrived", what: "Dorset" })],
      [coach, item(second, plan("Dorset", { startsAt: "12:00" }))],
    ]) {
      const rows = await rowsFor(`${first} and ${second}`, ...items);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatch(/^Coach, Fri, Mar 5, 9 AM to 12 PM/);
    }
  });

  it("isn't unsure because of the hour of the next thing", async () => {
    for (const second of ["taxi at 1:30 PM", "and at 1:30 PM the taxi"]) {
      const rows = await rowsFor(
        `Friday we land at 1:05 PM ${second}`,
        item(second, plan("Taxi", { startsAt: "13:30" })),
      );
      expect(rows, second).toEqual([LANDS, TAXI]);
    }
    const lesson = "sledding class at 2:30 PM";
    const rows = await rowsFor(
      `Friday we land at 1:05 PM ${lesson}`,
      item(lesson, plan("Sledding class", { startsAt: "14:30" })),
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatch(/^Flight, Fri, Mar 5, Afternoon \(Arrives at 1:05/);
  });

  it("is one flight with the hour that it leaves, and loses neither", async () => {
    const flight = plan("Flight", { startsAt: "09:00" });
    for (const [first, second] of [
      ["Our flight leaves at 9 AM", "lands at 11:30 AM Friday"],
      ["Friday the flight is at 9 AM", "we land at 11:30 AM"],
    ]) {
      const said = `${first} and ${second}`;
      for (const items of [
        [item(first, flight)],
        [item(first, flight), item(second)],
        [item(first, flight), item(second, { do: "arrived", what: "" })],
        [
          item(first, flight),
          item(second, plan("Flight lands", { startsAt: "11:30" })),
        ],
        [
          item(first, flight),
          item(second, plan("Flight", { endsAt: "11:30" })),
        ],
      ]) {
        expect(await rowsFor(said, ...items), second).toEqual([
          "Flight, Fri, Mar 5, 9 AM to 11:30 AM",
        ]);
      }
    }
  });

  it("is of the ride that was told before it", async () => {
    const first = "Our coach leaves at 2 PM Friday";
    const second = "gets in at 5:10 PM";
    const coach = item(first, plan("Coach", { startsAt: "14:00" }));
    for (const items of [
      [coach],
      [coach, item(second, { do: "arrived", what: "" })],
      [coach, item(second, plan("Arrival", { startsAt: "17:10" }))],
    ]) {
      const rows = await rowsFor(`${first} and ${second}`, ...items);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatch(/^Coach, Fri, Mar 5, 2 PM/);
      expect(rows[0]).toContain("5:10 PM");
    }
  });

  it("is when they are there for the coach, and not when it gets in", async () => {
    const said = "We arrive at 9:30 AM on Friday for the coach";
    for (const [what, over] of [
      ["Coach", { note: "Arrives at 9:30 AM" }],
      ["Coach to", { note: "Arrives at 9:30 AM" }],
      ["Coach", { endsAt: "09:30" }],
      ["Coach", { startsAt: "09:30" }],
    ] as const) {
      expect(await rowsFor(said, item(said, plan(what, over)))).toEqual([
        "Coach, Fri, Mar 5, 9:30 AM",
      ]);
    }
  });
});

describe("asking a model", () => {
  it("goes only to who keeps and learns nothing, is paid for already, and gets no more than it needs", async () => {
    const model = answering({ items: [] });
    await readByModel("massage on saturday", facts(), model);
    const [call] = model.doGenerateCalls;
    expect(call.providerOptions?.gateway).toMatchObject({
      only: ["token-pass"],
      zeroDataRetention: true,
      disallowPromptTraining: true,
    });
    const sent = JSON.stringify(call.prompt);
    expect(sent).toContain("Dinner at Doc Ponds");
    for (const kept of [
      "Red dress",
      "Toothpaste",
      "Summit Road",
      "Home Street",
      "Sam Lee",
    ]) {
      expect(sent).not.toContain(kept);
    }
  });

  it("gives way to the rules when there is none, or it fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await readByModel("massage", facts(), null)).toBeNull();
    const broken = new MockLanguageModelV4({
      doGenerate: async () => {
        throw new Error("no credit left for: massage");
      },
    });
    expect(await readByModel("massage", facts(), broken)).toBeNull();
    expect(
      await readByModel("massage", facts(), answering("nonsense")),
    ).toBeNull();
    expect(JSON.stringify(warn.mock.calls)).not.toContain("massage");
  });

  it("keeps the day she opens with, when the model leaves it out", async () => {
    const rows = await rowsFor(
      "On Sunday aquarium at 10 and then bowling at 2",
      item("aquarium at 10", {
        do: "plan",
        what: "Aquarium",
        startsAt: "10:00",
      }),
      item("bowling at 2", { do: "plan", what: "Bowling", startsAt: "14:00" }),
    );
    expect(rows).toEqual([
      "Aquarium, Sun, Mar 7, 10 AM",
      "Bowling, Sun, Mar 7, 2 PM",
    ]);
  });

  it("makes no plan of what the model finds no plan in", async () => {
    const read = (said: string) =>
      readByModel(
        said,
        facts(),
        answering({ items: [{ said, isQuestion: false, may: [] }] }),
      );
    expect(await read("so then we could")).toEqual([
      { said: "so then we could", may: [] },
    ]);
    expect((await read("write me a poem about snow"))?.[0].may).toEqual([]);
  });

  it("keeps the name short, and the rest as its notes", async () => {
    const all = facts();
    const meant = await readByModel(
      "take train from albany to lakeport and arrive at 4:10 lunch somewhere",
      all,
      answering({
        items: [
          item("take train from albany to lakeport and arrive at 4:10", {
            do: "plan",
            what: "Train to Lakeport",
            day: "2027-03-05",
            note: "Arrives at 4:10 PM. From Albany",
          }),
          item("lunch somewhere", {
            do: "plan",
            what: "Lunch somewhere",
            day: "2027-03-05",
            part: "lunch",
          }),
        ],
      }),
    );
    const words = workOut(meant ?? [], all).heard.map(({ may: [step] }) => {
      const { title, detail, note } = wordsFor(step, all.people);
      return [title, detail, note];
    });
    expect(words).toEqual([
      [
        "Train to Lakeport",
        "Fri, Mar 5, Afternoon",
        "Arrives at 4:10 PM. From Albany",
      ],
      ["Lunch", "Fri, Mar 5, Lunch", undefined],
    ]);
  });

  it("asks which dinner when it was the model that picked one", async () => {
    const [row] = await rowsFor(
      "push dinner back to 8:15",
      item("push dinner back to 8:15", {
        do: "change",
        what: "Dinner at Doc Ponds",
        startsAt: "20:15",
      }),
    );
    expect(row.split(" | ")).toHaveLength(2);
    // With its own word it is that one, and with its day as well.
    const named = await rowsFor(
      "push doc ponds back to 8:15",
      item("push doc ponds back to 8:15", {
        do: "change",
        what: "Dinner at Doc Ponds",
        startsAt: "20:15",
      }),
      item("dinner on saturday is now at 5:45", {
        do: "change",
        what: "Dinner",
        day: "2027-03-06",
        startsAt: "17:45",
      }),
    );
    expect(named.map((one) => one.split(" | ").length)).toEqual([1, 1]);
    expect(named[1]).toContain("Sat");
  });
});

describe("what a model likes to take wrong", () => {
  it("keeps the hours of a hotel with the hotel", async () => {
    const said = "Harbor Inn Friday to Sunday, in at 3, out at 11";
    const stay = { do: "plan", what: "Harbor Inn", day: "2027-03-05" };
    const all = { ...facts(), plans: [] };
    const read = async (...items: object[]) => {
      const meant = await readByModel(said, all, answering({ items }));
      return workOut(meant ?? [], all).heard.map(({ may: [step] }) =>
        step.do === "plan"
          ? [
              step.draft.title,
              step.draft.when,
              step.draft.until,
              step.draft.out,
            ]
          : step.do,
      );
    };
    const once = [["Harbor Inn", { at: 15 * 60 }, "2027-03-07", 11 * 60]];
    expect(
      await read(
        item(said, {
          ...stay,
          lastDay: "2027-03-07",
          startsAt: "15:00",
          endsAt: "11:00",
        }),
      ),
    ).toEqual(once);
    expect(
      await read(
        item("Harbor Inn Friday to Sunday", { ...stay, lastDay: "2027-03-07" }),
        item("in at 3", { ...stay, startsAt: "15:00" }),
        item("out at 11", {
          do: "change",
          what: "Harbor Inn",
          endsAt: "11:00",
        }),
      ),
    ).toEqual(once);
  });

  it("adds a stay that is still to come, and doesn't tick it off", async () => {
    expect(
      await rowsFor(
        "check into the Marlowe on Sunday",
        item("check into the Marlowe on Sunday", {
          do: "checked-in",
          what: "The Marlowe",
          day: "2027-03-07",
        }),
      ),
    ).toEqual([expect.stringMatching(/^The Marlowe, Sun, Mar 7/)]);
  });

  it("buys what a phone hears as standing by", async () => {
    expect(
      await rowsFor(
        "by some snacks",
        item("by some snacks", { do: "pack", what: "snacks" }),
      ),
    ).toEqual([expect.stringMatching(/^Buy snacks, Fri/)]);
  });

  it("says what never came back, and reads nothing into it", async () => {
    expect(
      await rowsFor(
        "museum sunday at ten, puppet theater at two",
        item("museum sunday at ten", {
          do: "plan",
          what: "Museum",
          day: "2027-03-07",
          startsAt: "10:00",
        }),
      ),
    ).toEqual(["Museum, Sun, Mar 7, 10 AM", "? puppet theater at two"]);
  });

  it("keeps what a meal is made of, whatever the model calls it", async () => {
    expect(
      await rowsFor(
        "dumplings at noon on sunday",
        item("dumplings at noon on sunday", {
          do: "plan",
          what: "Lunch",
          day: "2027-03-07",
          startsAt: "12:00",
        }),
      ),
    ).toEqual(["Lunch, Sun, Mar 7, 12 PM (Dumplings)"]);
  });

  it("keeps the hour they leave by, and the one they are done by", async () => {
    expect(
      await rowsFor(
        "monday check out by 10, sunday pottery until 4",
        item("monday check out by 10", {
          do: "checked-out",
          what: "",
          day: "2027-03-08",
          endsAt: "10:00",
        }),
        item("sunday pottery until 4", {
          do: "plan",
          what: "Pottery",
          day: "2027-03-07",
          endsAt: "16:00",
        }),
      ),
    ).toEqual([
      "Check in at Pine Lodge, Check out Mon, Mar 8, 10 AM",
      "Pottery, Sun, Mar 7 (Until 4 PM)",
    ]);
  });

  it("puts a plan on the day of the one that was just changed", async () => {
    expect(
      await rowsFor(
        "push the spa to 1 and then smoothies at 4",
        item("push the spa to 1", {
          do: "change",
          what: "Spa",
          startsAt: "13:00",
        }),
        item("smoothies at 4", {
          do: "plan",
          what: "Smoothies",
          startsAt: "16:00",
        }),
      ),
    ).toEqual([
      "Spa, was Sat, Mar 6, 10 AM, Sat, Mar 6, 1 PM",
      "Smoothies, Sat, Mar 6, 4 PM",
    ]);
  });

  it("puts into the details what the model left out of them", async () => {
    expect(
      await rowsFor(
        "sunday the planetarium at 7 doors open at 6, bring binoculars",
        item("sunday the planetarium at 7 doors open at 6, bring binoculars", {
          do: "plan",
          what: "Planetarium",
          day: "2027-03-07",
          startsAt: "19:00",
          note: "Bring binoculars",
        }),
      ),
    ).toEqual([
      "Planetarium, Sun, Mar 7, 7 PM (Sunday the planetarium at 7 doors open at 6, bring binoculars)",
    ]);
    expect(
      await rowsFor(
        "sunday the planetarium at 7, it's in the old mill",
        item("sunday the planetarium at 7, it's in the old mill", {
          do: "plan",
          what: "Planetarium",
          day: "2027-03-07",
          startsAt: "19:00",
          note: "In the old mill",
        }),
      ),
    ).toEqual(["Planetarium, Sun, Mar 7, 7 PM (In the old mill)"]);
  });

  it("shows the one thing of a list that did not come back", async () => {
    expect(
      await rowsFor(
        "pack the sandals and the travel pillow",
        item("pack the sandals and the travel pillow", {
          do: "pack",
          what: "Sandals",
        }),
      ),
    ).toEqual(["Sandals, To pack, for Ann", "? the travel pillow"]);
  });

  it("leaves at home what is not coming along", async () => {
    expect(
      await rowsFor(
        "i'm not bringing the umbrella",
        item("i'm not bringing the umbrella", {
          do: "unpack",
          what: "umbrella",
        }),
      ),
    ).toEqual(["Umbrella, Stays at home"]);
  });

  it("asks for the hour rather than keep one nobody said", async () => {
    expect(
      await rowsFor(
        "aquarium on sunday",
        item("aquarium on sunday", {
          do: "plan",
          what: "Aquarium",
          day: "2027-03-07",
          startsAt: "10:00",
        }),
      ),
    ).toEqual(["Aquarium, Sun, Mar 7"]);
  });

  it("leaves out what is left out, however it comes back", async () => {
    const text = "Everything is packed except my umbrella";
    const all = { do: "packed", what: "everything" };
    const umbrella = { what: "umbrella" };
    const right = [
      expect.stringMatching(/^Black boots, .*, Packed, without Umbrella$/),
    ];
    for (const items of [
      [item(text, { do: "packed", what: "everything except my umbrella" })],
      [item(text, all)],
      [item(text, all, { ...umbrella, do: "unpack" })],
      [item(text, { ...umbrella, do: "leave-home" }, all)],
      [
        item("Everything is packed", all),
        item("except my umbrella", { ...umbrella, do: "unpack" }),
      ],
      [
        item("Everything is packed", all),
        item("umbrella", { ...umbrella, do: "pack" }),
      ],
    ]) {
      expect(await rowsFor(text, ...items), JSON.stringify(items)).toEqual(
        right,
      );
    }
    const suitcase = { do: "pack", bag: "suitcase" };
    expect(
      await rowsFor(
        "put everything in the suitcase except the umbrella and the red dress",
        item("everything in the suitcase", { ...suitcase, what: "everything" }),
        item("the umbrella and the red dress", {
          ...suitcase,
          what: "umbrella, red dress",
        }),
      ),
    ).toEqual([
      expect.stringMatching(
        /, Goes in Blue suitcase, without Red dress and Umbrella$/,
      ),
    ]);
  });

  it("leaves out what is named beside it, however that comes back", async () => {
    const umbrella = { what: "umbrella" };
    const packed = { do: "packed", what: "everything" };
    const text = "Everything is packed, only my umbrella is still drying";
    const [whole, but] = text.split(", ");
    for (const items of [
      [item(text, packed)],
      [item(whole, packed)],
      [item(text, packed, { ...umbrella, do: "packed" })],
      [item(whole, packed), item(but)],
      [item(whole, packed), item(but, { ...umbrella, do: "pack" })],
      [item(whole, packed), item(but, { ...umbrella, do: "unpack" })],
      [
        item(whole, packed),
        item(but, { do: "todo", what: "dry the umbrella" }),
      ],
    ]) {
      const [first, ...others] = await rowsFor(text, ...items);
      expect(first, JSON.stringify(items)).toMatch(
        /^Black boots, .*, Packed, without Umbrella$/,
      );
      expect(others.join()).not.toMatch(/Packed|at home/);
    }
    const goes = "Everything goes in the suitcase";
    const into = { do: "pack", what: "everything", bag: "suitcase" };
    for (const out of ["but leave the umbrella out", "I'll carry the umbrella"])
      for (const items of [
        [item(`${goes}, ${out}`, into)],
        [item(goes, into), item(out, { ...umbrella, do: "leave-home" })],
        [item(goes, into), item(out, { ...umbrella, do: "unpack" })],
        [item(goes, into), item(out)],
      ]) {
        const [first] = await rowsFor(`${goes}, ${out}`, ...items);
        expect(first, JSON.stringify(items)).toMatch(/, without Umbrella$/);
      }
    const rows = await rowsFor(
      `${goes}, but leave the umbrella out`,
      item(goes, into),
      item("but leave the umbrella out", { ...umbrella, do: "leave-home" }),
    );
    expect(rows.slice(1)).toEqual(["? Left as it is."]);
  });

  it("puts the others beside the one thing that came back", async () => {
    const said = "I haven't packed the umbrella yet, but everything else is";
    const text = `${said} packed`;
    const [first] = await rowsFor(
      text,
      item("I haven't packed the umbrella yet", {
        do: "pack",
        what: "umbrella",
      }),
    );
    expect(first).toMatch(/^Black boots, .*, Packed$/);
    expect(first).not.toContain("Umbrella");
    for (const what of ["umbrella", "All packed", "Packing"]) {
      expect(
        await rowsFor(
          "All packed except the umbrella",
          item("All packed except the umbrella", { do: "packed", what }),
        ),
        what,
      ).toEqual([
        expect.stringMatching(/^Black boots, .*, Packed, without Umbrella$/),
      ]);
    }
  });

  it("misses what the model stopped before", async () => {
    const said = "Mark everything packed, but I can't find my umbrella";
    const all = { do: "packed", what: "everything" };
    for (const words of ["Mark everything packed", said]) {
      expect(await rowsFor(said, item(words, all)), words).toEqual([
        expect.stringMatching(/, Packed, without Umbrella$/),
        "? Left as it is.",
      ]);
    }
  });

  it("is not asked for what she only puts as a question", async () => {
    const model = answering({
      items: [
        item("add mittens to the carry-on", {
          do: "pack",
          what: "mittens",
          bag: "carry-on",
        }),
      ],
    });
    const meant = await readByModel(
      "Can you add mittens to the carry-on?",
      facts(),
      model,
    );
    const sent = JSON.stringify(model.doGenerateCalls[0].prompt);
    expect(sent).toContain("add mittens to the carry-on.");
    expect(sent).not.toMatch(/can you add/i);
    expect(workOut(meant ?? [], facts()).heard).toHaveLength(1);
  });

  it("tells what is worn after getting dressed as it is", async () => {
    const model = answering({ items: [] });
    await readByModel(
      "Getting dressed for dinner, green dress and a clutch",
      facts(),
      model,
    );
    const sent = JSON.stringify(model.doGenerateCalls[0].prompt);
    expect(sent).toContain("wearing green dress, a clutch for dinner");
  });

  it("never ticks what is named after an except", async () => {
    const umbrella = { do: "packed", what: "umbrella" };
    expect(
      await rowsFor(
        "Almost done packing except for the umbrella",
        item("the umbrella", umbrella),
      ),
    ).toEqual(["? On your list, not packed yet: Umbrella."]);
    // Where all is packed but one, the model may keep only that one.
    const [rest, ...more] = await rowsFor(
      "I'm done packing except for the umbrella",
      item("except for the umbrella", umbrella),
    );
    expect(rest).toContain("without Umbrella");
    expect(more.join()).not.toMatch(/umbrella/i);
  });

  it("puts in a bag what goes there, and ticks it only when it is", async () => {
    const umbrella = { do: "packed", what: "umbrella", bag: "carry-on" };
    const goes = ["Umbrella, Goes in Carry-on"];
    const isIn = ["Umbrella, Packed, in Carry-on"];
    const rowOf = async (text: string, said = text) =>
      (await rowsFor(text, item(said, umbrella))).slice(0, 1);
    const said = "My umbrella goes in the carry-on";
    expect(await rowOf(said)).toEqual(goes);
    expect(await rowOf(said, "umbrella")).toEqual(goes);
    expect(await rowOf("My umbrella should go in my carry-on")).toEqual(goes);
    const both =
      "The boots go in the suitcase and the umbrella in the carry-on";
    expect(await rowOf(both, "the umbrella in the carry-on")).toEqual(goes);
    for (const there of [
      "The umbrella's in the carry-on",
      "I've got my umbrella in the carry-on",
      "My umbrella is already in the carry-on",
    ]) {
      expect(await rowOf(there), there).toEqual(isIn);
    }
    const mixed =
      "The boots go in the suitcase and the umbrella is in the carry-on";
    expect(await rowOf(mixed, "the umbrella is in the carry-on")).toEqual(isIn);
  });

  it("takes a number said with its thing for how many", async () => {
    const said = "change the red dress to three";
    const answers = ["three", "three red dresses"].map((newName) =>
      rowsFor(said, item(said, { do: "restyle", what: "red dress", newName })),
    );
    const [plain, full] = await Promise.all(answers);
    expect(plain).toEqual([expect.stringContaining("3")]);
    expect(full).toEqual(plain);
  });

  it("makes two of two bags, and leaves neither out", async () => {
    const said =
      "I put the umbrella in the carry-on and the rest in the suitcase";
    const rows = await rowsFor(
      said,
      item(
        said,
        { do: "packed", what: "umbrella", bag: "carry-on" },
        { do: "packed", what: "rest", bag: "suitcase" },
      ),
    );
    expect(rows).toEqual([
      "Umbrella, Packed, in Carry-on",
      expect.stringMatching(/^Black boots, .*, Packed, in Blue suitcase$/),
    ]);
    expect(rows[1]).not.toContain("Umbrella");
  });

  it("puts in a bag what is to go there, and ticks what is there", async () => {
    const umbrella = { do: "packed", what: "umbrella", bag: "carry-on" };
    const goes = ["Umbrella, Goes in Carry-on"];
    const isIn = ["Umbrella, Packed, in Carry-on"];
    const put = "put the umbrella in the carry-on";
    expect(await rowsFor(put, item(put, umbrella))).toEqual(goes);
    const words = "the umbrella in the carry-on";
    expect(await rowsFor(put, item(words, umbrella))).toEqual(goes);
    expect(await rowsFor(`I ${put}`, item(put, umbrella))).toEqual(isIn);
    expect(await rowsFor(`I already ${put}`, item(words, umbrella))).toEqual(
      isIn,
    );
  });

  it("leaves at home what she takes back before it is packed", async () => {
    const said = "no wait not the umbrella";
    expect(
      await rowsFor(said, item(said, { do: "unpack", what: "umbrella" })),
    ).toEqual(["Umbrella, Stays at home"]);
    const open = "I have not packed the umbrella yet";
    expect(
      await rowsFor(open, item(open, { do: "unpack", what: "umbrella" })),
    ).toEqual(["? On your list, not packed yet: Umbrella."]);
  });
});

describe("how much the model may write", () => {
  /** Stops at the most it may write, as the real one does. */
  const writing = (answer: unknown) =>
    new MockLanguageModelV4({
      doGenerate: async (asked) => {
        const whole = JSON.stringify(answer);
        // About four letters to a token.
        const text = whole.slice(0, (asked.maxOutputTokens ?? 0) * 4);
        const unified = text === whole ? "stop" : "length";
        return {
          ...(await answering(answer).doGenerate(asked)),
          content: [{ type: "text", text }],
          finishReason: { unified, raw: undefined },
        };
      },
    });
  const told = (many: number) => {
    const all = Array.from({ length: many }, (_, at) => `walk number ${at}`);
    return {
      text: all.join(", "),
      answer: { items: all.map((what) => item(what, { do: "plan", what })) },
    };
  };

  it("is enough for a whole trip told at once", async () => {
    const { text, answer } = told(60);
    const meant = await readByModel(text, facts(), writing(answer));
    expect(meant).toHaveLength(60);
  });

  it("says in the log that an answer was cut off, and none of its words", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { text, answer } = told(400);
    expect(await readByModel(text, facts(), writing(answer))).toBeNull();
    const logged = warn.mock.calls.flat().join(" ");
    expect(logged).toContain("length");
    expect(logged).not.toContain("walk");
  });
});

describe("how long the model may take", () => {
  it("is longer for a whole weekend told in one breath", () => {
    expect(waitFor("dinner at Doc Ponds at 7 on Friday")).toBe(8000);
    expect(waitFor("and then the spa at 10 ".repeat(20))).toBe(15_800);
    expect(waitFor("and then the spa at 10 ".repeat(100))).toBe(20_000);
  });
});
