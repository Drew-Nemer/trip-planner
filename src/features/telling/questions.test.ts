import { describe, expect, it } from "vitest";
import { type Ask, askOf } from "./questions";

const HEARD: [question: string, ask: Ask][] = [
  ["Did I pack the swimsuit?", { ask: "packed", things: "the swimsuit" }],
  ["Have I already packed my boots", { ask: "packed", things: "my boots" }],
  [
    "Is my curling iron packed yet?",
    { ask: "packed", things: "my curling iron" },
  ],
  ["Is the hat in my suitcase?", { ask: "packed", things: "the hat" }],
  ["Which bag is the hat in?", { ask: "packed", things: "the hat" }],
  ["When do we leave for dinner?", { ask: "leave", what: "dinner" }],
  [
    "What time do I need to get ready for the spa?",
    { ask: "leave", what: "the spa" },
  ],
  ["What time should we leave?", { ask: "leave" }],
  [
    "When do we leave the hotel on Monday?",
    { ask: "leave", day: "on Monday", from: "the hotel" },
  ],
  ["What time are we leaving Sunday?", { ask: "leave", day: "Sunday" }],
  ["When do we leave the hotel?", { ask: "leave", from: "the hotel" }],
  [
    "When does the train leave on Friday?",
    { ask: "when", what: "the train on Friday" },
  ],
  ["What time is dinner on Friday?", { ask: "when", what: "dinner on Friday" }],
  ["Is dinner at 8?", { ask: "when", what: "dinner" }],
  ["When's the spa?", { ask: "when", what: "the spa" }],
  ["when does the ski lesson start", { ask: "when", what: "the ski lesson" }],
  ["When do we check in?", { ask: "when", what: "check in" }],
  ["Where are we staying?", { ask: "stay" }],
  ["where do we sleep", { ask: "stay" }],
  ["What is left to book?", { ask: "unbooked" }],
  ["Where is the spa?", { ask: "where", what: "the spa" }],
  ["Where did I put my passport?", { ask: "where", what: "my passport" }],
  ["Is dinner booked?", { ask: "booked", what: "dinner" }],
  ["Did we book the spa yet?", { ask: "booked", what: "the spa" }],
  ["What are we doing on Saturday?", { ask: "day", day: "on Saturday" }],
  ["What's the plan for tomorrow", { ask: "day", day: "for tomorrow" }],
  ["What do we have on Sunday?", { ask: "day", day: "on Sunday" }],
  [
    "Do we have anything Saturday night?",
    { ask: "day", day: "Saturday night" },
  ],
  ["What's next?", { ask: "next" }],
  ["What am I wearing to dinner?", { ask: "worn", what: "dinner" }],
  ["What should I wear Friday?", { ask: "worn", what: "Friday" }],
];

describe("what is asked", () => {
  it.each([
    "What's left to pack?",
    "what do I still need to pack",
    "What haven't I packed yet?",
    "Is there anything left to pack?",
    "Did I pack everything?",
    "Is everything packed?",
    "Am I done packing?",
    "What am I forgetting?",
    "Check my things",
  ])("hears what is left: %s", (question) => {
    expect(askOf(question)).toEqual({ ask: "left" });
  });

  it.each(HEARD)("hears %s", (question, ask) => {
    expect(askOf(question)).toEqual(ask);
  });

  it.each([
    "What's the weather on Saturday?",
    "How are you?",
    "Which restaurant is best?",
    "Why is it so cold?",
    "Should we bring the dog?",
  ])("leaves alone what the trip can't say: %s", (question) => {
    expect(askOf(question)).toBeNull();
  });
});
