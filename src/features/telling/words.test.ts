import { describe, expect, it } from "vitest";
import { readTold } from "./by-rules";
import type { Step } from "./steps";
import { ANN, facts, SAM } from "./test-trip";
import { answerFor, savedWords, wordsFor } from "./words";
import { workOut } from "./work-out";

const rowsFor = (text: string) => {
  const all = facts();
  return workOut(readTold(text, all.around), all).heard.map(({ may }) => may);
};
const stepsFor = (text: string) => rowsFor(text).map(([step]) => step);
const says = (step: Step) => {
  const { title, detail, was, problem } = wordsFor(step, [ANN, SAM]);
  return [title, was && `was ${was}`, detail, problem]
    .filter(Boolean)
    .join(" | ");
};

describe("what a row says", () => {
  it("says a new plan with its day and time", () => {
    expect(
      stepsFor("Massage Saturday at 3. Drinks on Sunday").map(says),
    ).toMatchInlineSnapshot(`
      [
        "Massage | Sat, Mar 6, 3 PM",
        "Drinks | Sun, Mar 7",
      ]
    `);
  });
  it("says what changes, and how it was", () => {
    expect(
      stepsFor(
        "Move the spa to Sunday at 2. Cancel the skating. The spa is booked",
      ).map(says),
    ).toMatchInlineSnapshot(`
      [
        "Spa | was Sat, Mar 6, 10 AM | Sun, Mar 7, 2 PM",
        "Skating | Sat, Mar 6, 5:30 PM, comes off your plan",
        "Spa | booked",
      ]
    `);
  });
  it("warns that a booking is not changed with the seller", () => {
    expect(
      stepsFor("Move dinner at Doc Ponds to 8").map(says),
    ).toMatchInlineSnapshot(`
      [
        "Dinner at Doc Ponds | was Fri, Mar 5, 7 PM | Fri, Mar 5, 8 PM | Only here. The booking itself isn’t changed.",
      ]
    `);
  });
  it("says whose a thing is and where it goes", () => {
    expect(
      stepsFor(
        "Pack 3 sweaters in the blue suitcase. I packed the red dress. Leave the swimsuit at home. Remind me to call the vet by Thursday",
      ).map(says),
    ).toMatchInlineSnapshot(`
      [
        "3 Sweaters | To pack, for Ann, in Blue suitcase",
        "Red dress | Packed",
        "Swimsuit | Stays at home",
        "Call the vet | To do, by Thu, Mar 4",
      ]
    `);
  });
});

describe("this or that", () => {
  it("names what each answer is", () => {
    const [may] = rowsFor("I packed my boots");
    expect(may.map((one) => answerFor(one, may))).toMatchInlineSnapshot(`
      [
        "Black boots",
        "Snow boots",
        "Both",
      ]
    `);
    const [dinners] = rowsFor("Move dinner to 8");
    expect(
      dinners.map((one) => answerFor(one, dinners)),
    ).toMatchInlineSnapshot(`
      [
        "Dinner at Doc Ponds, Fri, Mar 5, 7 PM",
        "Dinner, Sat, Mar 6, 7 PM",
      ]
    `);
  });
});

describe("what was saved", () => {
  it("counts each kind", () => {
    const people = [ANN, SAM];
    expect(savedWords(stepsFor("Massage Saturday at 3"), people)).toBe(
      "Massage is on Saturday at 3 PM",
    );
    expect(savedWords(stepsFor("Move the spa to Sunday at 2"), people)).toBe(
      "Spa: now Sun, Mar 7, 2 PM",
    );
    expect(savedWords(stepsFor("I packed the red dress"), people)).toBe(
      "Red dress: packed",
    );
    expect(
      savedWords(
        stepsFor(
          "Massage Saturday at 3. Drinks on Sunday. Pack a hat and gloves",
        ),
        people,
      ),
    ).toMatchInlineSnapshot(`"2 plans added and 2 things listed"`);
  });
});
