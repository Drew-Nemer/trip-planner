import { describe, expect, it } from "vitest";
import { newPlanFrom } from "@/features/add-plan/new-plan";
import { readTold } from "./by-rules";
import type { Facts } from "./facts";
import type { Meant } from "./meant";
import { facts } from "./test-trip";
import { workOut } from "./work-out";

const clock = (at: number) =>
  `${Math.floor(at / 60)}:${String(at % 60).padStart(2, "0")}`;

/** Every plan that comes of it, with all that is known of it. */
function rowsOf(told: Meant[], all: Facts) {
  const { heard, rest } = workOut(told, all);
  return [
    ...heard.map(({ may }) =>
      may
        .map((step) => {
          if (step.do === "change") {
            return `${step.was.title}: ${JSON.stringify(step.change)}`;
          }
          if (step.do !== "plan") return step.do;
          const { title, day, when, until, out, status, note } = step.draft;
          return [
            title,
            day?.slice(-2),
            when &&
              ("at" in when ? clock(when.at) : "part" in when && when.part),
            until && `to ${until.slice(-2)}`,
            out && `out ${clock(out)}`,
            status === "booked" && "booked",
            note && `(${note})`,
          ]
            .filter(Boolean)
            .join(" ");
        })
        .join(" | "),
    ),
    ...rest.map(({ said, why }) => `? ${why ?? said}`),
  ];
}

const bare = () => facts({ plans: [] });
const tell = (text: string, all = bare()) =>
  rowsOf(readTold(text, all.around), all);

describe("a hotel that is told in more than one go", () => {
  it.each([
    [
      "Harbor Inn Friday to Sunday. Check in at 3 and check out at 11",
      ["Harbor Inn 05 15:00 to 07 out 11:00"],
    ],
    [
      "Harbor Inn Friday. Dinner at 7. Check out Sunday at 11",
      ["Harbor Inn 05 to 07 out 11:00", "Dinner 05 19:00"],
    ],
    [
      "We're staying at the Marlowe from Friday to Sunday, not booked yet",
      ["The Marlowe 05 to 07"],
    ],
    [
      "Our hotel is the Marlowe Friday to Sunday, it's booked",
      ["The Marlowe 05 to 07 booked"],
    ],
  ])("is one stay: %s", (text, expected) => {
    expect(tell(text)).toEqual(expected);
  });

  it("is the stay on the trip where none was told", () => {
    const all = facts();
    expect(tell("Check in at 4", all)).toEqual([
      'Check in at Pine Lodge: {"start_time":"16:00"}',
    ]);
    expect(tell("Check out at 10", all)).toEqual([
      'Check in at Pine Lodge: {"end_time":"10:00"}',
    ]);
    expect(tell("Check out at 11", all)).toEqual(["? On your plan already."]);
    expect(tell("The hotel is not booked yet", all)).toEqual([
      'Check in at Pine Lodge: {"status":"planned"}',
    ]);
  });

  it("is one stay when a model names it a second time", () => {
    const line = "Harbor Inn Mar 5 to Mar 7";
    const all = bare();
    const plan = (one: string) => ({ do: "plan" as const, line: one });
    expect(
      rowsOf(
        [
          { said: "Harbor Inn", may: [{ ...plan(line), isStay: true }] },
          { said: "check in at 3", may: [plan("Harbor Inn Mar 5 3 PM")] },
          { said: "out at 11", may: [plan("Check out Mar 7 11 AM")] },
        ],
        all,
      ),
    ).toEqual(["Harbor Inn 05 15:00 to 07 out 11:00"]);
    // Another one is another one.
    expect(tell("Harbor Inn Friday. Pine Lodge Saturday at 3")).toHaveLength(2);
  });
});

describe("a plan that is told in two sentences", () => {
  it.each([
    ["Aquarium Saturday. The aquarium is at 10", ["Aquarium 06 10:00"]],
    [
      "We're going to the aquarium Saturday. We go at 10",
      ["Aquarium 06 10:00"],
    ],
    ["Dinner at Rosa's Friday. That's at 7", ["Dinner at Rosa's 05 19:00"]],
    // Two hours are two plans, and so are two days.
    [
      "Shuttle Friday at 9. Shuttle Friday at 4",
      ["Shuttle 05 9:00", "Shuttle 05 16:00"],
    ],
    [
      "Breakfast Friday at 9. Breakfast Saturday",
      ["Breakfast 05 9:00", "Breakfast 06 morning"],
    ],
  ])("is one: %s", (text, expected) => {
    expect(tell(text)).toEqual(expected);
  });
});

describe("a journey told by when it leaves and when it gets in", () => {
  const leaves = "Flight Mar 5 9 AM";
  const lands = "Flight Mar 5 Arrives at 11:30 AM";
  it.each([
    ["one after the other", leaves, lands, [["09:00", "11:30"]]],
    ["the other way round", lands, leaves, [["09:00", "11:30"]]],
    [
      "over night",
      "Flight Mar 5 10 PM",
      "Flight Mar 5 Arrives at 6 AM",
      [["22:00", "06:00"]],
    ],
    ["the same one twice", lands, lands, [[null, "11:30"]]],
    [
      "beside another one",
      "Flight Mar 5 9 AM - 11:30 AM",
      "Flight Mar 5 Arrives at 5 PM",
      [
        ["09:00", "11:30"],
        [null, "17:00"],
      ],
    ],
    [
      "as two that get in",
      lands,
      "Flight Mar 5 Arrives at 5 PM",
      [
        [null, "11:30"],
        [null, "17:00"],
      ],
    ],
  ])("keeps both hours: %s", (_, first, second, expected) => {
    const told = [first, second].map(
      (line): Meant => ({ said: line, may: [{ do: "plan", line }] }),
    );
    const { heard } = workOut(told, bare());
    const saved = heard.map(({ may: [step] }) => {
      if (step.do !== "plan") return step.do;
      const { start_time, end_time } = newPlanFrom(step.draft);
      return [start_time, end_time].map((at) => at?.slice(0, 5) ?? null);
    });
    expect(saved).toEqual(expected);
  });
});

describe("what wakes them", () => {
  it.each([
    [
      "Saturday wake up at 7 and breakfast at 8",
      ["Breakfast 06 8:00 (Wake up at 7 AM)"],
    ],
    [
      "Saturday wake up at 7 then ice skating at 10",
      ["Ice skating 06 10:00 (Wake up at 7 AM)"],
    ],
    [
      "Alarm at 6:30 for the shuttle at 7 on Saturday",
      ["Shuttle 06 7:00 (Alarm at 6:30)"],
    ],
    ["Set an alarm for 7 to get breakfast", ["Breakfast 05 7:00 (Alarm at 7)"]],
    // When the ferry goes was not said.
    ["Set an alarm for 6 for the ferry", ["Ferry 05 (Alarm at 6)"]],
  ])("is a note of what comes first: %s", (text, expected) => {
    expect(tell(text)).toEqual(expected);
  });
});

describe("two things in one evening", () => {
  it.each([
    [
      "Bowling and karaoke Friday night at 9",
      ["Bowling 05 evening", "Karaoke 05 21:00"],
    ],
    [
      "Saturday night bingo and board games at 8",
      ["Bingo 06 evening", "Board games 06 20:00"],
    ],
    [
      "sledding and swimming Saturday morning",
      ["Sledding 06 morning", "Swimming 06 morning"],
    ],
  ])("are two plans: %s", (text, expected) => {
    expect(tell(text)).toEqual(expected);
  });
});

describe("somewhere to eat", () => {
  it.each([
    [
      "Look for somewhere to have lunch Saturday",
      ["Lunch 06 lunch (Look for somewhere)"],
    ],
    [
      "Find a place to eat Friday night",
      ["Somewhere to eat 05 evening (Find a place)"],
    ],
    [
      "Booked a table for two at the Copper Kettle Friday at 7",
      ["Dinner at the Copper Kettle 05 19:00 booked (Table for two)"],
    ],
    ["We have a table at Rosa's Friday", ["Table at Rosa's 05 booked"]],
  ])("is a plan: %s", (text, expected) => {
    expect(tell(text)).toEqual(expected);
  });
});

describe("which dinner it is", () => {
  it.each([
    "For Saturday, move dinner to 8",
    "On Saturday dinner should be at 8",
    "Move Saturday's dinner to 8",
  ])("is the one on the day before its name: %s", (text) => {
    const all = facts();
    const change = {
      do: "change" as const,
      what: "Dinner",
      to: "Mar 6 8 PM",
    };
    expect(rowsOf([{ said: text, may: [change] }], all)).toEqual([
      expect.stringMatching(/^Dinner: .*"start_time":"20:00"/),
    ]);
  });

  it("goes to another day where that was said", () => {
    const change = { do: "change" as const, what: "Dinner", to: "Mar 7" };
    expect(
      rowsOf(
        [{ said: "Move Saturday's dinner to Sunday", may: [change] }],
        facts(),
      ),
    ).toEqual(['Dinner: {"day":"2027-03-07"}']);
  });
});
