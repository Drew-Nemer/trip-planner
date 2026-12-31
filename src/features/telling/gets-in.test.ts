import { describe, expect, it } from "vitest";
import { withItsArrival } from "./gets-in";

const read = (what: string, over = {}) => ({
  what,
  startsAt: null as string | null,
  endsAt: null as string | null,
  note: null as string | null,
  ...over,
});
const NO_HOURS = { startsAt: null, endsAt: null };

describe("an hour that an AI took for the wrong end of a journey", () => {
  it.each([
    ["the coach to Dorset arrives saturday at 6:10 pm", { startsAt: "18:10" }],
    ["the coach to Dorset arrives saturday at 6:10 pm", { endsAt: "18:10" }],
    ["coach to Dorset gets in 6:10", { startsAt: "18:10", endsAt: "18:10" }],
    ["coach to Dorset arrives January 3 at 6:10", { startsAt: "18:10" }],
    ["the coach leaves Lakeport and arrives at 6:10", { startsAt: "18:10" }],
    ["coach arrives at 6:10, not sure when it leaves", { startsAt: "18:10" }],
    [
      "not sure when the coach leaves, it gets to Dorset at 6:10",
      { startsAt: "18:10" },
    ],
    ["we arrive saturday at ten past 6 on the coach", { endsAt: "18:10" }],
    ["the coach pulls in at 6:10", { startsAt: "18:10" }],
    ["coach is due in saturday at 6:10 pm", { startsAt: "18:10" }],
    ["the coach gets back to Dorset at 6:10", { startsAt: "18:10" }],
    ["the coach gets back into Dorset at 6:10", { startsAt: "18:10" }],
    ["the coach gets us home by 6:10", { startsAt: "18:10" }],
    ["we get back at 6:10 on the coach", { startsAt: "18:10" }],
    ["the coach rolls in at 6:10", { startsAt: "18:10" }],
    ["the coach is supposed to reach Dorset at 6:10", { startsAt: "18:10" }],
    ["saturday at 6:10 the coach gets in", { startsAt: "18:10" }],
    ["coach gets in at 5, no wait, 6:10 pm", { startsAt: "18:10" }],
    ["coach gets in at 5 sorry at 6:10 on saturday", { startsAt: "18:10" }],
    ["coach gets in at 5, actually make that 6:10", { endsAt: "18:10" }],
    ["our coach gets to Dorset at 6:10 in the evening", {}],
    ["our coach gets to Dorset at 6:10 pm", {}],
    ["the coach pulls in at 6:10", { note: "Pulls in at 6:10 PM" }],
    [
      "coach to Dorset arriving saturday 6:10 pm",
      { note: "Arrives Saturday at 6:10 PM" },
    ],
  ])("is when it gets in: %s", (said, over) => {
    expect(withItsArrival(read("Coach to Dorset", over), said)).toEqual({
      ...read("Coach to Dorset"),
      note: "Arrives at 6:10 PM",
    });
  });

  it("keeps the rest of the note, and says the hour once", () => {
    const over = { endsAt: "18:10", note: "Arrives at 6:10 PM. With June" };
    expect(
      withItsArrival(read("Coach to Dorset", over), "coach with June"),
    ).toMatchObject({ ...NO_HOURS, note: "Arrives at 6:10 PM. With June" });
  });

  it.each([
    ["coach to Dorset at 9:30", "09:30"],
    ["coach to Dorset leaves at 9:30, arrives in the afternoon", "09:30"],
    ["coach at 9:30, arrives at 3:25", "09:30"],
    ["once we arrive at 3 take the coach to Dorset", "15:00"],
    ["arrive at the bus station by 9:30 for the coach to Dorset", "09:30"],
    ["the coach arrives at the stop at 9:30", "09:30"],
    ["the coach pulls into the bus station at 9:30", "09:30"],
    ["we arrive at 9:30 for the coach to Dorset", "09:30"],
    ["get back at 9:30 to catch the coach to Dorset", "09:30"],
    ["at 9:30 take the coach that gets in late", "09:30"],
    ["coach to Dorset from the docks at 9:30", "09:30"],
    ["get back on the coach at 9:30", "09:30"],
    ["we get in the coach at 9:30", "09:30"],
    ["when we get back at 9:30 take the coach to Dorset", "09:30"],
    ["coach to Dorset arrives in the evening, leaves at 3", "15:00"],
    ["watch the coach that gets in at 9:30", "09:30"],
    ["we arrive at 6:10, wait for the coach at 7", "19:00"],
    // Another hour than the one it handed over.
    ["the coach arrives at 6:10, then a coach to Dorset", "19:00"],
  ])("stays when it leaves: %s", (said, startsAt) => {
    const one = read("Coach to Dorset", { startsAt });
    expect(withItsArrival(one, said)).toEqual(one);
  });

  it("takes the usual half of the day, where none was said", () => {
    const coach = read("Coach to Dorset");
    for (const [said, note] of [
      ["the coach pulls in at 6:10", "Arrives at 6:10 PM"],
      ["the coach pulls in at 10:40", "Arrives at 10:40 AM"],
      ["the coach pulls in at noon", "Arrives at 12 PM"],
      ["the coach pulls in at midnight", "Arrives at midnight"],
      ["the coach pulls in at 14", "Arrives at 2 PM"],
      ["the coach pulls in at 9 at night", "Arrives at 9 PM"],
      ["Saturday evening the coach pulls in at 9", "Arrives at 9 PM"],
    ]) {
      expect(withItsArrival(coach, said)).toEqual({ ...coach, note });
    }
  });

  it("takes no length and no number for an hour", () => {
    const coach = read("Coach to Dorset");
    for (const said of [
      "the coach gets in in about 20 minutes",
      "the coach gets in in about 2 hours",
      "the coach pulls in at 45 Main Street",
    ]) {
      expect(withItsArrival(coach, said), said).toEqual(coach);
    }
  });

  it("doesn't take a shuttle for the coach that it waits for", () => {
    const said = "coach arrives at 3:25 then the shuttle to Pine Lodge";
    const shuttle = read("Shuttle to Pine Lodge", { startsAt: "15:25" });
    expect(withItsArrival(shuttle, said)).toEqual(shuttle);
  });

  it("knows whose landing it is", () => {
    const said = "we land at 1:05 then the taxi to Pine Lodge";
    const over = { startsAt: "13:05" };
    const taxi = read("Taxi to Pine Lodge", over);
    expect(withItsArrival(taxi, said)).toEqual(taxi);
    for (const [what, words] of [
      ["Flight", said],
      ["Ferry to Dorset", "the ferry lands at 1:05"],
    ]) {
      expect(withItsArrival(read(what, over), words)).toMatchObject({
        ...NO_HOURS,
        note: "Arrives at 1:05 PM",
      });
    }
  });

  it("lets a drive that goes nowhere end when it ends", () => {
    const drive = read("Drive around the lake", { endsAt: "16:00" });
    const said = "drive around the lake until 4";
    expect(withItsArrival(drive, said)).toEqual(drive);
  });

  it("leaves a journey with both hours alone, and what is no journey", () => {
    const both = read("Coach", { startsAt: "09:30", endsAt: "15:25" });
    expect(withItsArrival(both, "coach at 9:30 arrives 3:25")).toEqual(both);
    const guest = read("Meet June", { startsAt: "18:10" });
    expect(withItsArrival(guest, "June arrives at 6:10")).toEqual(guest);
  });
});

describe("a journey called after its arrival", () => {
  it.each([
    "Coach to arrivals",
    "Coach arrivals",
    "Coach arrival",
  ])("is called what it is: %s", (what) => {
    const said = "coach arrives saturday at 3:25pm";
    for (const over of [
      { startsAt: "15:25" },
      { note: "Arrives at 3:25 PM" },
    ]) {
      expect(withItsArrival(read(what, over), said)).toMatchObject({
        ...NO_HOURS,
        what: "Coach",
        note: "Arrives at 3:25 PM",
      });
    }
    expect(withItsArrival(read(what), "coach arrives saturday")).toEqual(
      read("Coach"),
    );
  });

  it("keeps a name that means something else", () => {
    const taxi = read("Taxi on arrival", { startsAt: "15:00" });
    expect(withItsArrival(taxi, "taxi on arrival at 3")).toEqual(taxi);
    const walk = read("Shuttle to arrivals", { startsAt: "15:00" });
    expect(withItsArrival(walk, "shuttle to arrivals at 3")).toEqual(walk);
  });
});
