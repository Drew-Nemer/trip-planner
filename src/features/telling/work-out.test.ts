import { describe, expect, it } from "vitest";
import { SAT, SUN } from "@/features/itinerary/test-plans";
import { readTold } from "./by-rules";
import type { Facts } from "./facts";
import type { Step } from "./steps";
import { facts } from "./test-trip";
import { workOut } from "./work-out";

const clock = (minutes: number) =>
  `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;

/** What a step does, in few words. */
function short(step: Step): string {
  switch (step.do) {
    case "plan": {
      const { title, day, when, status, place, goesTo } = step.draft;
      const { outside } = step;
      return [
        `new ${title}`,
        outside ? `not on the trip: ${outside}` : day?.slice(-2),
        when && ("at" in when ? clock(when.at) : "part" in when && when.part),
        status === "booked" && "booked",
        place && `at ${place.says}`,
        goesTo && `at the ${goesTo}`,
      ]
        .filter(Boolean)
        .join(", ");
    }
    case "change":
      return `${step.was.title}: ${Object.entries(step.change)
        .filter(([, value]) => value !== null)
        .map(([key, value]) => `${key} ${value}`)
        .join(", ")}`;
    case "drop":
      return `off ${step.plan.title} ${step.plan.day.slice(-2)}`;
    case "pack":
      return [
        `pack ${step.quantity > 1 ? `${step.quantity} ` : ""}${step.name}`,
        step.who ?? "shared",
        step.bag?.name,
        step.isPacked && "packed",
        step.isGot && "got",
      ]
        .filter(Boolean)
        .join(", ");
    case "tick":
      return `${step.isPacked ? "in" : "out"} ${step.items.map(({ name }) => name).join(" + ")}${step.bag ? `, ${step.bag.name}` : ""}`;
    case "place":
      return `${step.items.map(({ name }) => name).join(" + ")} to ${step.bag.name}`;
    case "amount":
      return `${step.quantity} ${step.item.name}`;
    case "leave":
      return `leave ${step.items.map(({ name }) => name).join(" + ")}`;
    case "wear": {
      const { look, for: to } = step;
      const on = [
        ...step.on.map(({ name }) => name),
        ...step.made.map((name) => `new ${name}`),
      ].join(" + ");
      const off = step.off.map(({ name }) => name).join(" + ");
      const what =
        to &&
        ("plan" in to
          ? `${to.plan.title} ${to.plan.day.slice(-2)}`
          : "told" in to
            ? `new ${to.told.draft.title}`
            : `${to.day.slice(-2)} ${clock(to.place)}`);
      return [
        `${look ? `look ${look.name}${look.choice ? ` ${look.choice}` : ""}` : "new look"} for ${what}`,
        step.who !== "ann" && step.who,
        on && `on ${on}`,
        off && `off ${off}`,
      ]
        .filter(Boolean)
        .join(", ");
    }
    case "restyle":
      return `${step.item.name} is now ${step.name}${step.look ? ` ${JSON.stringify(step.look)}` : ""}`;
    case "todo":
      return `todo ${step.title}${step.due ? ` by ${step.due}` : ""}`;
    case "reach":
      return `${step.step} ${step.plan.title}`;
  }
}

const tell = (text: string, more: Partial<Facts> = {}) => {
  const all = facts(more);
  const { heard, rest } = workOut(readTold(text, all.around), all);
  return [
    ...heard.map(({ may }) => may.map(short).join(" | ")),
    ...rest.map(({ said, why }) => `? ${why ?? said}`),
  ];
};

describe("plans", () => {
  it.each([
    ["Sunday brunch at 11", ["new Brunch, 07, 11:00"]],
    ["hot tub on Sunday evening", ["new Hot tub, 07, evening"]],
    [
      "we have dinner reservations at Harrison's Sunday at 7",
      ["new Dinner at Harrison's, 07, 19:00, booked"],
    ],
    [
      "museum on Wednesday at 2",
      ["new Museum, not on the trip: Wednesday, 14:00"],
    ],
  ])("adds: %s", (text, expected) => {
    expect(tell(text)).toEqual(expected);
  });

  it("knows a place of the trip by its name, and fills in no guess", () => {
    expect(tell("Hot cocoa at Pine Mountain Sunday at 10")).toEqual([
      "new Hot cocoa at Pine Mountain, 07, 10:00, at Pine Mountain, 1 Summit Road",
    ]);
    expect(tell("Ski lesson on Sunday at 10")).toEqual([
      "new Ski lesson, 07, 10:00",
    ]);
    expect(tell("nap at the hotel Sunday at 3")).toEqual([
      "new Nap at the hotel, 07, 15:00, at the stay",
    ]);
  });

  it("lands on tomorrow while they are there", () => {
    const around = { ...facts().around, near: SAT, today: SAT };
    expect(tell("ski lesson tomorrow at 10", { around })).toEqual([
      "new Ski lesson, 07, 10:00",
    ]);
  });

  it("asks when there is one like it that day", () => {
    expect(tell("Saturday dinner at Harrison's at 8")).toEqual([
      "Dinner: title Dinner at Harrison's, start_time 20:00, end_time 22:00 | new Dinner at Harrison's, 06, 20:00",
    ]);
    expect(tell("Saturday spa at 10")).toEqual(["? On your plan already."]);
  });

  it.each([
    ["move the spa to Sunday at 2", [`Spa: day ${SUN}, start_time 14:00`]],
    [
      "move dinner to 8",
      ["Dinner at Doc Ponds: start_time 20:00 | Dinner: start_time 20:00"],
    ],
    ["move Saturday's dinner to 8", ["Dinner: start_time 20:00"]],
    ["push skating back an hour", ["Skating: start_time 18:30"]],
    [
      "change Friday's dinner to Hen of the Wood",
      ["Dinner at Doc Ponds: title Dinner at Hen of the Wood, status planned"],
    ],
    ["change skating to snowshoeing", ["Skating: title Snowshoeing"]],
    ["move the spa to the 20th of June", ["? Jun 20 isn’t on this trip."]],
    ["move the spa to Wednesday at 2", ["? Wednesday isn’t on this trip."]],
    ["Can we push Saturday's dinner to eight?", ["Dinner: start_time 20:00"]],
    // However it is said, a sentence never becomes the name of a dinner.
    [
      "We were hoping dinner could be at 8",
      ["Dinner at Doc Ponds: start_time 20:00, end_time 22:00"],
    ],
    ["nap before dinner Friday at 5", ["new Nap before dinner, 05, 17:00"]],
    ["the spa is booked for 11", ["Spa: status booked, start_time 11:00"]],
    ["dinner at Doc Ponds is confirmed", ["? Booked already."]],
    ["cancel the spa", ["off Spa 06"]],
    ["skip dinner", ["off Dinner at Doc Ponds 05 | off Dinner 06"]],
    [
      "cancel the helicopter",
      ["? Nothing on your plan is called “helicopter”."],
    ],
    ["I need to cancel the spa", ["todo Cancel the spa | off Spa 06"]],
  ])("changes: %s", (text, expected) => {
    expect(tell(text)).toEqual(expected);
  });

  it("takes the last hour that was said", () => {
    expect(tell("Museum Sunday at ten, wait no make that eleven")).toEqual([
      "new Museum, 07, 11:00",
    ]);
    expect(tell("Move the spa to 2, no, 3")).toEqual(["Spa: start_time 15:00"]);
    expect(tell("Drive home Monday, no Sunday")).toEqual([
      "new Drive home, 07, at the home",
    ]);
  });

  it("follows “it” back to what was just said", () => {
    expect(tell("Sunday brunch at 11. Make it 10")).toEqual([
      "new Brunch, 07, 10:00",
    ]);
    expect(tell("move the spa to Sunday. Make it 3")).toEqual([
      `Spa: day ${SUN}, start_time 15:00`,
    ]);
  });
});

describe("things", () => {
  it.each([
    ["pack a scarf and two hats", ["pack Scarf, ann", "pack 2 Hats, ann"]],
    ["pack the red dress", ["? On your packing list already."]],
    [
      "pack Sam's gloves and our snacks",
      ["pack Gloves, sam", "pack Snacks, shared"],
    ],
    ["pack the red dress in the carry-on", ["Red dress to Carry-on"]],
    ["put Sam's wool hat in the carry-on", ["Wool hat to Carry-on"]],
    ["put the wool hat in the carry-on", ["Wool hat to Carry-on"]],
    [
      "put the boots in the carry-on",
      [
        "Black boots to Carry-on | Snow boots to Carry-on | Black boots + Snow boots to Carry-on | pack Boots, ann, Carry-on",
      ],
    ],
    ["I packed the red dress", ["in Red dress"]],
    [
      "I packed my boots",
      ["in Black boots | in Snow boots | in Black boots + Snow boots"],
    ],
    // Still asked: "but not the snow boots" may have got lost on the way.
    [
      "Both boots are packed",
      ["in Black boots + Snow boots | in Black boots | in Snow boots"],
    ],
    [
      "I packed all of my boots",
      ["in Black boots + Snow boots | in Black boots | in Snow boots"],
    ],
    ["I packed the swimsuit", ["? Packed already."]],
    [
      "I packed my red dress and a scarf in the blue suitcase",
      ["in Red dress, Blue suitcase", "pack Scarf, ann, Blue suitcase, packed"],
    ],
    [
      "I packed the rain boots",
      ["in Black boots | in Snow boots | pack Rain boots, ann, packed"],
    ],
    [
      "everything is packed",
      ["in Black boots + Snow boots + Red dress + Umbrella"],
    ],
    ["Sam's hat is packed", ["in Wool hat"]],
    ["took the swimsuit out", ["out Swimsuit"]],
    ["not bringing the umbrella", ["leave Umbrella"]],
    ["not bringing the snorkel", ["? Staying at home already."]],
    ["move the red dress to the carry-on", ["Red dress to Carry-on"]],
    ["bought a mug for Mom", ["pack Mug for Mom, ann"]],
    ["remind me to call the sitter", ["todo Call the sitter"]],
  ])("%s", (text, expected) => {
    expect(tell(text)).toEqual(expected);
  });

  it("takes what is bought on the trip as a souvenir", () => {
    expect(tell("bought a mug for Mom", { isUnderWay: true })).toEqual([
      "pack Mug for Mom, ann, got",
    ]);
  });
});

describe("being there", () => {
  const at = (day: string, hour: number): Partial<Facts> => ({
    now: { today: day, minutes: hour * 60 },
    around: { ...facts().around, near: day, today: day },
    isUnderWay: true,
  });
  it.each([
    ["we checked in", "2027-03-05", 16, ["check-in Check in at Pine Lodge"]],
    [
      "just checked out",
      "2027-03-08",
      11,
      ["check-out Check in at Pine Lodge"],
    ],
    [
      "we've checked in",
      SUN,
      12,
      ["? There is no check-in on your plan today."],
    ],
    ["we've arrived", SAT, 17, ["here Skating"]],
    ["we're here", SAT, 9, ["here Spa"]],
    ["we arrived at the ski lesson", SAT, 10, ["here Ski lesson"]],
  ])("%s", (text, day, hour, expected) => {
    expect(tell(text, at(day, hour))).toEqual(expected);
  });
});
