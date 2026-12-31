import { describe, expect, it } from "vitest";
import { FRI, MON, SAT, SUN } from "@/features/itinerary/test-plans";
import {
  isAsking,
  isInOwnWords,
  isLetter,
  isTelling,
  readTold,
} from "./by-rules";

const around = { days: [FRI, SAT, SUN, MON], near: FRI, today: null };
/** Each thing as "do: words", which reads quicker than objects. */
const told = (text: string) =>
  readTold(text, around).map(({ may, said, isQuestion }) => {
    if (may.length === 0) return `${isQuestion ? "asked" : "unread"}: ${said}`;
    return may
      .map((one) => {
        switch (one.do) {
          case "plan":
            return `plan ${(one.near ?? around.near).slice(-2)}${one.isBooked ? " booked" : ""}: ${one.line}`;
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
          case "wear":
            return [
              `wear${one.whom ? ` ${one.whom}` : ""}`,
              one.things && `on ${one.things}`,
              one.off && `off ${one.off}`,
              one.plan && `for ${one.plan}`,
            ]
              .filter(Boolean)
              .join(", ");
          case "restyle":
            return `restyle: ${one.what} > ${one.as}`;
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

describe("what is worn", () => {
  it.each([
    [
      "For dinner Friday, I'm wearing the black dress, gold heels and a clutch",
      ["wear, on the black dress, gold heels, a clutch, for dinner Friday"],
    ],
    [
      "I'm wearing the black dress to dinner Friday and the red one Saturday",
      [
        "wear, on the black dress, for dinner Friday",
        "wear, on the red one, for Saturday",
      ],
    ],
    [
      "I'm wearing the black dress and gold heels to dinner Friday and boots to the skating",
      [
        "wear, on the black dress, gold heels, for dinner Friday",
        "wear, on boots, for the skating",
      ],
    ],
    [
      "I'll wear my red dress on Saturday night with the black boots",
      ["wear, on my red dress, the black boots, for Saturday night"],
    ],
    [
      "On Sunday I'm wearing jeans and a white tee and Monday the black dress",
      [
        "wear, on jeans, a white tee, for Sunday",
        "wear, on the black dress, for Monday",
      ],
    ],
    [
      "Snow boots instead of the black boots for skating",
      ["wear, on Snow boots, off the black boots, for skating"],
    ],
    [
      "Outfit for dinner Saturday: red dress, black boots",
      ["wear, on red dress, black boots, for dinner Saturday"],
    ],
    [
      "Make me an outfit for the spa with a robe and slippers",
      ["wear, on a robe, slippers, for the spa"],
    ],
    [
      "Sam is wearing the blue suit to dinner",
      ["wear Sam, on the blue suit, for dinner"],
    ],
    [
      "Dinner at Joe Beef Sunday at 7 wearing the red dress and black boots",
      [
        "plan 07: Dinner at Joe Beef at 7",
        "wear, on the red dress, black boots",
      ],
    ],
    [
      "Dinner Sunday at 7 in the red dress",
      ["plan 07: Dinner at 7", "wear, on the red dress"],
    ],
    [
      "Dinner Sunday at 7, red dress, gold heels",
      ["plan 07: Dinner at 7", "wear, on red dress, gold heels"],
    ],
    [
      "Put the turtleneck and jeans together for the ferry",
      ["wear, on the turtleneck, jeans, for the ferry"],
    ],
    [
      "Can you put together the turtleneck, jeans and boots for skating?",
      ["wear, on the turtleneck, jeans, boots, for skating"],
    ],
    [
      "Pair the black dress with the gold heels for dinner Friday",
      ["wear, on the black dress, the gold heels, for dinner Friday"],
    ],
    [
      "Use the red dress for dinner and pack a hat",
      ["wear, on the red dress, for dinner", "pack: a hat"],
    ],
    [
      "For the ferry the leggings the fleece and the red hat",
      ["wear, on the leggings the fleece, the red hat, for the ferry"],
    ],
    [
      "For the ferry the blue raincoat",
      ["wear, on the blue raincoat, for the ferry"],
    ],
    [
      "Okay so for lunch Sunday I'm thinking the denim skirt the tights and a beret",
      ["wear, on the denim skirt the tights, a beret, for lunch Sunday"],
    ],
    [
      "For Sunday lunch swap the skirt for one of my jeans",
      ["wear, on one of my jeans, off the skirt, for Sunday lunch"],
    ],
    [
      "For Sunday lunch take off the beret and add the silk scarf",
      ["wear, on the silk scarf, off the beret, for Sunday lunch"],
    ],
    [
      "For Sunday lunch add the silk scarf",
      ["wear, on the silk scarf, for Sunday lunch"],
    ],
    [
      "For Sunday lunch I'm wearing the jeans instead of the skirt",
      ["wear, on the jeans, off the skirt, for Sunday lunch"],
    ],
    ["Take off the scarf", ["wear, off the scarf"]],
    ["Take the boots off the dinner look", ["wear, off the boots, for dinner"]],
    ["Add pearls to Saturday's outfit", ["wear, on pearls, for Saturday's"]],
    [
      "Make the red dress green and long",
      ["restyle: the red dress > green long"],
    ],
    [
      "Give the black dress long sleeves",
      ["restyle: the black dress > long sleeves"],
    ],
    ["Change the color of the boots to brown", ["restyle: the boots > brown"]],
  ])("%s", (text, expected) => {
    expect(told(text)).toEqual(expected);
  });

  it.each([
    ["Make dinner 8", ["change: dinner > 8"]],
    ["Take the hat off the list", ["drop: the hat"]],
    ["Pack the black dress and boots", ["pack: the black dress and boots"]],
    [
      "Lunch at Red Hat, Main Street on Sunday at 1",
      ["plan 07: Lunch at Red Hat, Main Street at 1"],
    ],
    [
      "Shopping Sunday for boots, a hat",
      ["plan 07: Shopping for boots, a hat"],
    ],
    ["What should I wear to dinner?", ["asked: What should I wear to dinner?"]],
    ["I'm thinking the museum on Sunday", ["plan 07: thinking the museum"]],
    [
      "Put together a playlist for the drive on Sunday",
      ["plan 07: Put together a playlist for the drive"],
    ],
    [
      "Pick up a dress for dinner Friday",
      ["plan 05: Pick up a dress for dinner"],
    ],
  ])("is not: %s", (text, expected) => {
    expect(told(text)).toEqual(expected);
  });

  it("is told where a look is added, and a name is not", () => {
    const isTold = (text: string) => isTelling(text, "look", around);
    expect(isTold("Wearing the black dress to dinner")).toBe(true);
    expect(isTold("Make the black dress red")).toBe(true);
    expect(isTold("Black dress and gold heels")).toBe(false);
    expect(isTold("Black dress and gold heels to dinner")).toBe(true);
    expect(isTold("Dinner with Sam")).toBe(false);
    expect(isTold("Dinner with the girls")).toBe(false);
  });

  it.each([
    "For Sunday lunch swap the skirt for one of my jeans",
    "Okay so for lunch Sunday I'm thinking the denim skirt and a beret",
    "One more scarf",
    "I just packed the raincoat and the tights",
    "Everything is packed except the hair dryer",
    "I'm done packing",
    // Verb first and without a comma, as things are dictated.
    "Take jeans and a fleece for the ferry",
    "Have lunch in the denim skirt and a cardigan",
    "Go sailing wear a raincoat and jeans take cute pictures",
    "Lunch at Joe Beef denim skirt and sandals",
    "For the ferry warm leggings and a raincoat",
    "Do hair in a bun and pink lipstick for lunch",
    "Pack toothpaste and get a charger",
    "Put the raincoat and jeans in the suitcase",
    "Getting dressed for the ferry, warm leggings and a raincoat",
    "Finish packing and leave the hair dryer out",
  ])("is no name for an outfit: %s", (text) => {
    expect(isTelling(text, "look", around)).toBe(true);
  });

  it.each([
    "Fancy dinner",
    "Go dancing",
    "Get ready",
    "Pack light",
    "Something cute for the bar",
    "Red dress and heels",
    "Date night in black",
    "Going out",
    "Moving day",
    "Make-up and heels",
    "Drop waist dress",
    "Packed lunch",
    "Casual Friday",
  ])("is a name for an outfit: %s", (text) => {
    expect(isTelling(text, "look", around)).toBe(false);
  });

  it.each([
    "For the ferry the leggings the fleece and the red hat",
    "For Sunday lunch the denim skirt",
    "Sunday lunch the denim skirt and the tights",
    "Sunday lunch: denim skirt, tights, beret",
    "The denim skirt the tights and a beret for Sunday lunch",
    "For Sunday lunch take off the beret and add the silk scarf",
    "Have lunch in the denim skirt and a cardigan",
    "Go sailing wear a raincoat and jeans take cute pictures",
    "Sunday wear jeans and a gray cardigan",
    "For the ferry warm leggings and a raincoat",
    "Lunch outfit denim skirt and sandals",
    "Getting dressed for the ferry, warm leggings and a raincoat",
    "Getting ready for lunch, denim skirt, sandals",
    "Pack toothpaste and get a charger",
  ])("is no list of things to pack: %s", (text) => {
    expect(isTelling(text, "pack", around)).toBe(true);
  });

  it.each([
    "Hat and gloves for skating",
    "Friday night pajamas, slippers",
    "On running shoes, socks",
    "Lunch box, thermos",
    "Breakfast bars, coffee",
    "Morning vitamins, ibuprofen",
    "Socks for the hike",
    "Snacks for the drive",
    "The black boots the three sweaters the wool hat",
  ])("is a list of things to pack: %s", (text) => {
    expect(isTelling(text, "pack", around)).toBe(false);
  });

  it("is told where a plan is added, once it says what for", () => {
    const isTold = (text: string) => isTelling(text, "plan", around);
    expect(isTold("Black dress and gold heels for dinner")).toBe(true);
    expect(isTold("Put the turtleneck and jeans together for lunch")).toBe(
      true,
    );
    expect(isTold("Buy boots and gloves for the hike")).toBe(false);
    expect(isTold("Dress for dinner Friday")).toBe(false);
    // The iPhone's own apostrophe is one as well.
    expect(isTold("We're leaving at 9 on Friday")).toBe(true);
    expect(isTold("We’re leaving at 9 on Friday")).toBe(true);
    expect(isTelling("Hat and gloves for skating", "pack", around)).toBe(false);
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
        "plan 06: skiing",
        "plan 06: shopping",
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

describe("what is wished for", () => {
  it.each([
    ["Can we have dinner at 8 on Sunday?", ["plan 07: dinner at 8"]],
    ["Can we go skating Sunday?", ["plan 07: skating"]],
    [
      "We could have lunch at the lodge Sunday",
      ["plan 07: lunch at the lodge"],
    ],
    [
      "Wait at the hotel for Sam at 3",
      ["plan 05: Wait at the hotel for Sam at 3"],
    ],
    ["Changing of the guard on Sunday", ["plan 07: Changing of the guard"]],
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
    ["Can we push dinner to eight?", ["change: dinner > 8"]],
    ["Can we do dinner at 8 instead of 7", ["change: dinner > 8"]],
    ["Could we maybe move the spa to Sunday?", ["change: the spa > Sunday"]],
    ["What if we move the spa to 8?", ["change: the spa > 8"]],
    ["Is it possible to push dinner to 8?", ["change: dinner > 8"]],
    ["Maybe push the spa to eight", ["change: the spa > 8"]],
    ["We might move the spa to 8", ["change: the spa > 8"]],
    ["I'd like to move the spa to 8", ["change: the spa > 8"]],
    ["We're moving the spa to Sunday at 3", ["change: the spa > Sunday at 3"]],
    ["I moved dinner to 8", ["change: dinner > 8"]],
    ["The spa is at 8 now", ["change: The spa > 8"]],
    ["Make the spa 8 instead", ["change: the spa > 8"]],
    ["Can we skip the museum?", ["drop: the museum"]],
    ["Can you move dinner to 8?", ["change: dinner > 8"]],
    ["We cancelled the spa", ["drop: the spa"]],
    [
      "Museum around ten, wait no make that eleven",
      ["plan 05: Museum at 10", "change: that > 11"],
    ],
    [
      "Museum around ten wait no make that eleven",
      ["plan 05: Museum at 10", "change: that > 11"],
    ],
    [
      "Museum Sunday at ten. No, eleven thirty.",
      ["plan 07: Museum at 10", "change: that > at 11:30"],
    ],
    [
      "Skiing Saturday, sorry, Sunday morning",
      ["plan 06: Skiing", "change: that > Sunday morning"],
    ],
    [
      "Somebody has to print the tickets by Thursday",
      ["todo: print the tickets by Thursday"],
    ],
    ["We should call the hotel", ["todo: call the hotel"]],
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
    ["Is dinner at 8?", ["asked: Is dinner at 8?"]],
    ["Should we bring an umbrella?", ["asked: Should we bring an umbrella?"]],
    ["Can we check in early?", ["asked: Can we check in early?"]],
    ["Wait no", []],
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
    "At 3 massage",
    "Saturday at 3 kayaking",
    "Dinner at Hen of the Wood, Stowe",
    "Dinner at Hen of the Wood, 92 Stowe St, Waterbury",
    "Flight 8am, arrives 11",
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
  it.each([
    "What's the weather Saturday?",
    "How far is the airport?",
    "What did I forget?",
    "Who is going surfing",
    "who’s driving at 9",
    "Do they open at 11?",
    "Will the lifts open at 9?",
    "What's the weather in Stowe Saturday at 9",
    "Is it going to rain?",
    "Should I bring an umbrella?",
    "Can you tell me the weather?",
  ])("%s, asked, and no plan", (line) => {
    expect(isTelling(line, "plan", around)).toBe(true);
    expect(isTelling(line, "pack", around)).toBe(true);
    expect(isAsking(line, around)).toBe(true);
  });
  it.each([
    "Hike?",
    "Dinner at Rosa's?",
    "Which Wich lunch",
    "How to Train Your Dragon 7pm",
    "Will is picking us up at 5",
    "Do my nails Saturday",
    "Can we go skating Sunday?",
    "Do brunch at 11?",
    "Have drinks with Sam at 6?",
    "Will Smith movie at 7?",
    "Who's Afraid of Virginia Woolf Saturday at 8",
    "Are You There bar at 9",
  ])("%s, a plan all the same", (line) => {
    expect(isTelling(line, "plan", around)).toBe(false);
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

describe("a letter that was copied whole", () => {
  const table =
    "Your table is booked\nDoc Ponds\nFriday 7:00 PM\nParty of 2\nMain Street\nReservation 4411\nWe hold it for 15 minutes";

  it.each([
    "Dear Ann, we look forward to welcoming you to Pine Lodge on Friday.",
    "Thanks for your message about the coffee machine. We will get back to you on Monday at 9 with an answer.",
    "Your ride leaves Friday at 9. Questions? Write to rides@example.com",
    "Pine Lodge, check-in Friday at 4 PM, check-out Sunday. See https://example.com/stay",
    table,
  ])("stays out of the model: %s", (letter) => {
    expect(isLetter(letter)).toBe(true);
  });

  it.each([
    "We're staying at Pine Lodge from Friday to Sunday and dinner is at 7, the reservation is under my name",
    "Pack your red scarf and the charger, and on Saturday we go skating at 3",
    "Socks\nCharger\nToothbrush\nHat\nGloves\nScarf\nBook\nSnacks",
    "Move dinner to 8 and add the confirmation number 4411",
  ])("is not what was said or listed: %s", (said) => {
    expect(isLetter(said)).toBe(false);
  });
});

describe("days that belong to the name beside them", () => {
  it.each([
    ["Pine Lodge, Friday to Sunday", "Pine Lodge, Friday to Sunday"],
    ["Hotel, Mar 5 to 7", "Hotel, Mar 5 to 7"],
    ["Friday to Sunday, Pine Lodge", "Friday to Sunday, Pine Lodge"],
  ])("%s is one stay", (said, line) => {
    expect(isTelling(said, "plan", around)).toBe(false);
    const told = readTold(said, around);
    expect(told.map(({ may }) => may)).toEqual([
      [expect.objectContaining({ do: "plan", line })],
    ]);
  });
});

describe("a line that is no plain plan", () => {
  it.each([
    "The boat ride is not happening anymore",
    "That's all for today thanks",
    "I hope the roads will be clear by then",
    "Walk up to the old tower on the hill and look around",
    "Put yoga right after the boat ride",
    "Could we do the boat ride half an hour earlier",
  ])("%s goes on to be looked over", (said) => {
    expect(isTelling(said, "plan", around)).toBe(true);
    expect(isAsking(said, around)).toBe(false);
  });
});
