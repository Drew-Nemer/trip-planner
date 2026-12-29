import { describe, expect, it } from "vitest";
import { FRI, MON, SAT, SUN } from "@/features/itinerary/test-plans";
import { isInOwnWords, isTelling, readTold } from "./by-rules";

const around = { days: [FRI, SAT, SUN, MON], near: FRI, today: null };
/** Each thing as "do: words", which reads quicker than objects. */
const told = (text: string) =>
  readTold(text, around).map(({ may, said, isQuestion }) => {
    if (may.length === 0) return `${isQuestion ? "asked" : "unread"}: ${said}`;
    return may
      .map((one) => {
        switch (one.do) {
          case "plan":
            return `plan ${one.near?.slice(-2)}${one.isBooked ? " booked" : ""}: ${one.line}`;
          case "change":
            return `change: ${one.what} > ${one.to}`;
          case "book":
            return `book: ${one.what}${one.to ? ` > ${one.to}` : ""}`;
          case "drop":
            return `drop: ${one.what}`;
          case "todo":
            return `todo: ${one.line}`;
          case "pack":
            return `${one.isPacked ? "packed" : "pack"}${one.bag ? ` in ${one.bag}` : ""}: ${one.things}`;
          case "reach":
            return `${one.step}${one.what ? `: ${one.what}` : ""}`;
          default:
            return `${one.do}: ${one.things}`;
        }
      })
      .join(" | ");
  });

describe("a whole trip told in one breath", () => {
  it("becomes plans, things to pack and changes", () => {
    expect(
      told(
        "Okay so we're driving up Friday morning, leaving around 8, then lunch in Burlington at 1, check in at the lodge at 4 and dinner at Hen of the Wood at 7:30. Saturday we're skiing all day then hot tub. I need to pack my black boots, the red dress and a hat. I already packed my swimsuit. Move the spa to Sunday at 2. Don't forget the camera charger.",
      ),
    ).toEqual([
      "plan 05: driving up at 8am",
      "plan 05: lunch in Burlington at 1",
      "plan 05: check in at the lodge at 4",
      "plan 05: dinner at Hen of the Wood at 7:30",
      "plan 06: skiing all day",
      "plan 06: hot tub",
      "pack: my black boots, the red dress and a hat",
      "packed: my swimsuit",
      "change: the spa > Sunday at 2",
      "pack: the camera charger",
    ]);
  });
});

describe("what is told of plans", () => {
  it.each([
    [
      "We're having dinner at Prohibition Pig at 7 on Friday, spa Saturday at 4",
      ["plan 05: dinner at Prohibition Pig at 7", "plan 06: spa at 4"],
    ],
    [
      "Friday dinner with Sam and Lee at 7. Saturday spa",
      ["plan 05: dinner with Sam and Lee at 7", "plan 06: spa"],
    ],
    [
      "flight at 8am, arrives 11, then lunch",
      ["plan 05: flight at 8am, arrives 11", "plan 05: lunch"],
    ],
    [
      "dinner reservation at 7:30 p.m. Saturday we ski at nine",
      ["plan 05 booked: dinner reservation at 7:30 pm", "plan 06: ski at 9"],
    ],
    [
      "Saturday skiing, lunch, hot tub",
      ["plan 06: skiing", "plan 06: lunch", "plan 06: hot tub"],
    ],
    [
      "Saturday. We're going to the ice bar around 8. Then we might go skating",
      ["plan 06: ice bar at 8", "plan 06: maybe skating"],
    ],
    [
      "skiing and shopping Saturday, dinner in St. Johnsbury at six thirty",
      [
        "plan 06: skiing and shopping",
        "plan 06: dinner in St. Johnsbury at 6:30",
      ],
    ],
    [
      "Breakfast at the inn at 9 and Sunday brunch at 11",
      ["plan 05: Breakfast at the inn at 9", "plan 07: brunch at 11"],
    ],
    [
      "we have to leave by 9 on Monday and check out before that",
      ["plan 08: leave by 9", "plan 08: check out before that"],
    ],
  ])("%s", (text, expected) => {
    expect(told(text)).toEqual(expected);
  });
});

describe("what is told of things", () => {
  it.each([
    [
      "I packed my boots, tights and the red dress",
      ["packed: my boots, tights and the red dress"],
    ],
    ["the charger's already packed", ["packed: the charger"]],
    ["my passport is in my backpack", ["packed in backpack: my passport"]],
    [
      "I put the toothbrush in the blue suitcase",
      ["packed in blue suitcase: the toothbrush"],
    ],
    [
      "put the toothbrush in the blue suitcase",
      ["pack in blue suitcase: the toothbrush"],
    ],
    [
      "pack sunscreen in the carry-on and a hat",
      ["pack in carry-on: sunscreen", "pack: a hat"],
    ],
    ["I haven't packed the gloves yet", ["unpack: the gloves"]],
    ["the boots aren't packed", ["unpack: the boots"]],
    ["I'm not bringing the hair dryer", ["leave: the hair dryer"]],
    ["we don't need the snorkels anymore", ["leave: the snorkels"]],
    ["leave the umbrella at home", ["leave: the umbrella"]],
    ["don't forget to bring sunscreen", ["pack: sunscreen"]],
    ["remember the ski pass", ["pack: the ski pass"]],
    ["add wool socks to my list", ["pack: wool socks"]],
    ["I bought a mug for Mom", ["get: a mug for Mom"]],
    ["we got maple syrup and a candle", ["get: maple syrup and a candle"]],
    ["everything is packed", ["packed: everything"]],
  ])("%s", (text, expected) => {
    expect(told(text)).toEqual(expected);
  });
});

describe("what changes", () => {
  it.each([
    ["move dinner to 8", ["change: dinner > 8"]],
    ["Can you push the spa back an hour", ["change: the spa > an hour later"]],
    ["push dinner to Saturday", ["change: dinner > Saturday"]],
    ["change the spa from 2 to 4", ["change: the spa > 4"]],
    ["dinner is now at 8", ["change: dinner > 8"]],
    [
      "the massage got moved to Sunday at 10",
      ["change: the massage > Sunday at 10"],
    ],
    [
      "reschedule skiing for Sunday morning",
      ["change: skiing > Sunday morning"],
    ],
    ["change dinner to Prohibition Pig", ["change: dinner > Prohibition Pig"]],
    ["let's do lunch at 1 instead of 12", ["change: lunch > 1"]],
    ["make it 8", ["change: it > 8"]],
    ["cancel the spa", ["drop: the spa"]],
    ["the snowshoe tour got cancelled", ["drop: the snowshoe tour"]],
    ["we're not doing the brewery anymore", ["drop: the brewery"]],
    ["take the brewery off the plan", ["drop: the brewery"]],
    ["the hotel is booked", ["book: the hotel"]],
    ["I booked the spa for Saturday at 2", ["book: the spa > Saturday at 2"]],
    ["I need to cancel the spa", ["todo: Cancel the spa | drop: the spa"]],
    ["remind me to call the hotel Thursday", ["todo: call the hotel Thursday"]],
    [
      "I need to call the vet and book the dog sitter",
      ["todo: call the vet and book the dog sitter"],
    ],
  ])("%s", (text, expected) => {
    expect(told(text)).toEqual(expected);
  });
});

describe("what is no news", () => {
  it.each([
    ["I'm so excited for Friday!", []],
    ["That's it, thanks", []],
    ["What do I still need to pack?", ["asked: What do I still need to pack?"]],
    [
      "The weather looks lovely. Dinner at 7",
      ["unread: The weather looks lovely", "plan 05: Dinner at 7"],
    ],
  ])("%s", (text, expected) => {
    expect(told(text)).toEqual(expected);
  });
});

describe("a line that is typed as before", () => {
  it.each([
    "Fri dinner 7pm",
    "Dinner at Hen of the Wood, Stowe",
    "Dinner at Hen of the Wood, 92 Stowe St, Waterbury",
    "Flight 8am, arrives 11",
    "Skiing and shopping",
    "Pack 9am",
    "Pack up at 9",
    "Leave the hotel 10am",
    "Drop off the car at 9",
    "Drinks with Sam and Lee at 5",
    "Bring Sam to the airport 3pm",
    "Get ready",
    "Get tickets",
    "The Marlowe, 3 nights",
    "Museum, then",
    "Go Skate Boston",
    "Change of guard at 11",
    "Lunch and a walk",
  ])("%s", (line) => {
    expect(isTelling(line, "plan", around)).toBe(false);
  });
  it.each([
    "Black boots, 3 sweaters",
    "Socks and phone charger",
    "Ski pack",
    "Change of clothes",
    "Dinner dress",
    "Cancel-proof tights",
  ])("%s, to pack", (line) => {
    expect(isTelling(line, "pack", around)).toBe(false);
  });
  it("is told once there is more in it", () => {
    expect(isTelling("dinner at 7 and I packed my boots", "plan", around)).toBe(
      true,
    );
    expect(isTelling("I packed my boots", "plan", around)).toBe(true);
    expect(isTelling("I packed my boots", "pack", around)).toBe(true);
  });
});

describe("a paragraph as a dictation app pastes it", () => {
  const lines = (text: string) =>
    readTold(text, around).map(({ may: [first] }) =>
      first?.do === "plan" ? first.line : (first?.do ?? "not clear"),
    );

  it("says things the way people say them", () => {
    expect(
      lines(
        "Okay so Friday we get there around three, check in at the lodge, and dinner at Doc Ponds at seven. Saturday morning is the ski lesson at nine and then the spa at two.",
      ),
    ).toEqual([
      "arrive at 3",
      "check in at the lodge",
      "dinner at Doc Ponds at 7",
      "ski lesson at 9am",
      "spa at 2",
    ]);
    expect(
      lines("We're staying at Pine Lodge from Friday to Sunday. Drinks at 5"),
    ).toEqual(["Pine Lodge from Friday to Sunday", "Drinks at 5"]);
    expect(lines("The red dress is in the blue suitcase")).toEqual(["pack"]);
  });

  it("is told from a letter that a seller wrote", () => {
    expect(
      isInOwnWords(
        "We’re staying at Pine Lodge from Friday to Sunday, check in is at 4 pm and we have dinner reservations at 7.",
      ),
    ).toBe(true);
    for (const letter of [
      "Dear Ann, we look forward to welcoming you to Pine Lodge on Friday, March 5 at 4 PM.",
      "Your table is booked. Doc Ponds, Friday 7:00 PM. We hold it for 15 minutes.",
      "Pine Lodge\nCheck-in Friday, March 5\nCheck-out Sunday, March 7\nConfirmation 4411\nTotal $400\nOur address: 1 Summit Road\nCancel by March 1",
    ]) {
      expect(isInOwnWords(letter)).toBe(false);
    }
  });
});
