/**
 * Whatever is told ends up somewhere: on a plan, in its notes, or named as not
 * clear. Each of these once lost words, or landed on another day.
 */
import { describe, expect, it } from "vitest";
import { readTold } from "./by-rules";
import { facts } from "./test-trip";
import { wordsFor } from "./words";
import { workOut } from "./work-out";

const now = { today: "2027-03-01", minutes: 12 * 60 };

/** "Spa, was Sat, Mar 6, 10 AM > Sat, Mar 6, 11 AM (its note)", for each row. */
function rows(said: string, today = now.today): string[] {
  const trip = facts({
    now: { ...now, today },
    around: { ...facts().around, today },
  });
  const { heard, rest } = workOut(readTold(said, trip.around), trip);
  return [
    ...heard.map(({ may }) =>
      may
        .map((step) => {
          const { title, was, detail, note, problem } = wordsFor(
            step,
            trip.people,
          );
          return [
            `${title}${was ? `, was ${was}` : ""} > ${detail}`,
            note && `(${note})`,
            step.do === "plan" && problem,
          ]
            .filter(Boolean)
            .join(" ");
        })
        .join(" | "),
    ),
    ...rest.map(({ why }) => `? ${why}`),
  ];
}

describe("the day", () => {
  it.each([
    [
      "Tomorrow aquarium at 2",
      "Aquarium > Fri, Mar 5, 2 PM Tomorrow isn’t on this trip. Pick a day.",
    ],
    ["Move the spa to tomorrow", "? Tomorrow isn’t on this trip."],
    // Midnight ends the evening before it.
    ["Friday night bonfire at midnight", "Bonfire > Sat, Mar 6, 12 AM"],
    [
      "Bowling Saturday at 11 PM. Make that midnight",
      "Bowling > Sun, Mar 7, 12 AM",
    ],
    ["Gallery 3/7/2027 at 2pm", "Gallery > Sun, Mar 7, 2 PM"],
    ["Harbor Hotel, 3 nights", "Harbor Hotel > Fri, Mar 5, to Mon, Mar 8"],
  ])("%s", (said, row) => expect(rows(said)).toEqual([row]));

  it("puts what comes after a plan that is there already behind it", () => {
    const said = "Saturday pottery at 2, dinner at 8, live music after that";
    expect(rows(said).at(-1)).toBe("Live music > Sat, Mar 6, Evening");
  });

  it("names a plan with tickets after what it is", () => {
    const told = [
      "We bought tickets for the opera on Saturday at 7",
      "I have tickets to a concert on Saturday at 7",
      "We have two tickets for the gondola Sunday at 2",
    ];
    expect(told.flatMap((said) => rows(said))).toEqual([
      "Opera > Sat, Mar 6, 7 PM, booked",
      "Concert > Sat, Mar 6, 7 PM, booked",
      "Gondola > Sun, Mar 7, 2 PM, booked",
    ]);
  });

  it("knows tomorrow the evening before the trip", () => {
    expect(rows("Tomorrow aquarium at 2", "2027-03-04")).toEqual([
      "Aquarium > Fri, Mar 5, 2 PM",
    ]);
  });
});

describe("beside another plan", () => {
  it.each([
    [
      "Right after the ski lesson we get waffles",
      ["Waffles > Sat, Mar 6, 11 AM (Right after Ski lesson)"],
    ],
    [
      "Right after the spa, smoothies",
      ["Smoothies > Sat, Mar 6, 12 PM (Right after Spa)"],
    ],
    [
      "Before the spa we go to the bookshop",
      ["Bookshop > Sat, Mar 6 (Before Spa)"],
    ],
    [
      "So after the ski lesson, let's have waffles, then a nap",
      ["Waffles > Sat, Mar 6 (After Ski lesson)", "Nap > Sat, Mar 6"],
    ],
    ["After lunch, skating at 3", ["Skating > Fri, Mar 5, 3 PM (After lunch)"]],
    [
      "Before the Gallery Walk we get coffee",
      ["Coffee > Fri, Mar 5 (Before the Gallery Walk)"],
    ],
  ])("%s", (said, all) => expect(rows(said)).toEqual(all));
});

describe("what comes next", () => {
  it.each([
    [
      "Sunday tea at 4, then we walk along the river, then go back to change",
      [
        "Tea > Sun, Mar 7, 4 PM",
        "Walk along the river > Sun, Mar 7, Afternoon",
        "Getting ready > Sun, Mar 7, Afternoon (Go back to change)",
      ],
    ],
    // Told in one breath, but not in what order.
    [
      "Sunday skating at 2 and a nap",
      ["Skating > Sun, Mar 7, 2 PM", "Nap > Sun, Mar 7"],
    ],
  ])("%s", (said, all) => expect(rows(said)).toEqual(all));
});

describe("what was said with it", () => {
  it.each([
    [
      "Sleigh ride Sunday at 2 but only if it snows",
      ["Sleigh ride > Sun, Mar 7, 2 PM (But only if it snows)"],
    ],
    ["Maybe karaoke on Saturday", ["Karaoke > Sat, Mar 6, maybe"]],
    [
      "Tour at 3 and go bowling",
      ["Tour > Fri, Mar 5, 3 PM", "Bowling > Fri, Mar 5"],
    ],
    [
      "Pizza or tacos on Sunday night",
      ["Pizza or tacos > Sun, Mar 7, Evening"],
    ],
    ["The ferry comes at noon on Sunday", ["Ferry > Sun, Mar 7, 12 PM"]],
    ["Add sushi at 7 Sunday", ["Sushi > Sun, Mar 7, 7 PM"]],
    [
      "Check out at 11am, leave the keys in the box. Lunch at noon Sunday.",
      [
        "Check in at Pine Lodge > Gets a note (Leave the keys in the box)",
        "Lunch > Sun, Mar 7, 12 PM",
      ],
    ],
    [
      "Check out at 10 and pay the parking",
      [
        "Check in at Pine Lodge > Check out Mon, Mar 8, 10 AM (Pay the parking)",
      ],
    ],
    [
      "Harbor Hotel Friday to Sunday. Check in at 4, ask for the crib. Check out at 10",
      [
        "Harbor Hotel > Fri, Mar 5, 4 PM to Sun, Mar 7 10 AM (Ask for the crib)",
      ],
    ],
  ])("%s", (said, all) => expect(rows(said)).toEqual(all));
});

describe("a plan that is there already", () => {
  it.each([
    [
      "The dinner is at 8 on Saturday",
      "Dinner, was Sat, Mar 6, 7 PM > Sat, Mar 6, 8 PM | Dinner > Sat, Mar 6, 8 PM",
    ],
    // No day said: it is the one spa there is, and not a new one today.
    [
      "The spa starts at 11",
      "Spa, was Sat, Mar 6, 10 AM > Sat, Mar 6, 11 AM | Spa > Fri, Mar 5, 11 AM",
    ],
    ["Rename spa to massage", "Massage, was Spa > Sat, Mar 6, 10 AM"],
    [
      "Add Sam to dinner on Saturday",
      "? Who is going is picked on the plan itself: open “Dinner” and tap “Who’s going”.",
    ],
  ])("%s", (said, row) => expect(rows(said)).toEqual([row]));
});
