import { describe, expect, it } from "vitest";
import { withoutCanYou } from "./wishes";

describe("an ask put as a question", () => {
  it.each([
    ["Can you add mittens to the tote?", "add mittens to the tote."],
    ["could you please put a robe in the duffel", "put a robe in the duffel"],
    ["Okay, would you just move the spa to 2?", "Okay, move the spa to 2."],
    ["can you move the spa to 2.30?", "move the spa to 2.30."],
    [
      "I packed the boots and will you mark the hat as packed?",
      "I packed the boots and mark the hat as packed.",
    ],
    [
      "Dinner is at 7. Can you remind me to call the vet? Drinks at 9.",
      "Dinner is at 7. remind me to call the vet. Drinks at 9.",
    ],
    ["can you take the robe off my list?", "take the robe off my list."],
    [
      "can you add a hat, and what time is dinner?",
      "add a hat, and what time is dinner?",
    ],
  ])("%s", (said, plain) => {
    expect(withoutCanYou(said)).toBe(plain);
  });

  it.each([
    "Can we add a day?",
    "Can you see what's left?",
    "could you tell me when dinner is?",
    "Will it snow?",
    "What can you pack in a carry-on?",
    "How many bags can you put on the bus?",
    "Can you take skis on the bus?",
    "can you bring a dog there?",
  ])("leaves %s", (said) => {
    expect(withoutCanYou(said)).toBe(said);
  });
});
