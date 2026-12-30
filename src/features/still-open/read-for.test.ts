import { describe, expect, it } from "vitest";
import { FRI, plan, SUN } from "@/features/itinerary/test-plans";
import { readFor } from "./read-for";

const DAYS = [FRI, SUN];
const coach = plan({ title: "Coach to the valley", category: "travel" });
const TABLE = `Your reservation is confirmed
The Example Tavern
Friday, January 1, 2027 at 8:00 PM
Table for 2
Confirmation #: 77120`;

describe("readFor", () => {
  it("finds the booking for the plan it was pasted into", async () => {
    const dinner = plan({ title: "Dinner", category: "food" });
    expect(await readFor(dinner, TABLE, DAYS)).toMatchObject({
      plan: { start_time: "20:00", confirmation: "77120" },
    });
  });

  it("takes a ticket that doesn't say what kind it is", async () => {
    const ticket = `Your order is confirmed
Example Valley Express
Friday, January 1, 2027
2:40 PM
Order number: EX-3310`;
    expect(await readFor(coach, ticket, DAYS)).toMatchObject({
      plan: { start_time: "14:40", confirmation: "EX-3310" },
    });
  });

  it("says why nothing was filled in", async () => {
    const says = async (raw: string) => {
      const read = await readFor(coach, raw, DAYS);
      return "problem" in read ? read.problem : null;
    };
    expect(await says(TABLE)).toMatch(/booking for a table/);
    expect(await says("hello there")).toMatch(/No booking was found/);
    const lodge = plan({ title: "Example Lodge", category: "lodging" });
    expect(await readFor(lodge, "see you at noon", DAYS)).toMatchObject({
      problem: expect.stringMatching(/No booking was found/),
    });
    expect(await says(`Subject: Your booking is cancelled\n${TABLE}`)).toMatch(
      /cancelled/,
    );
  });
});
