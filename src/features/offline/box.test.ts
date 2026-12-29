import { describe, expect, it } from "vitest";
import {
  type Box,
  inOrder,
  madeAt,
  newsFor,
  putting,
  readBox,
  settled,
  waitingIn,
} from "./box";

const iso = (ms: number) => new Date(ms).toISOString();
const isText = (value: unknown): value is string => typeof value === "string";

describe("what a phone keeps until it is sent", () => {
  it("has the newest for each key, and only that waits", () => {
    let box = putting<string>({}, { bed: "dark", closet: "dark" }, 100);
    box = putting(box, { bed: "lit" }, 100);
    expect(waitingIn(box).map(([key, { value }]) => [key, value])).toEqual([
      ["bed", "lit"],
      ["closet", "dark"],
    ]);
    expect(box.bed.at).toBe(101);
  });

  it("keeps what was done again while the first was on its way", () => {
    const first = putting<string>({}, { bed: "dark" }, 100);
    const again = putting(first, { bed: "lit" }, 900);
    const box = settled(again, waitingIn(first), { saved: iso(1500) });
    expect(waitingIn(box)).toHaveLength(1);
    expect(box.bed.value).toBe("lit");
  });

  it("stays in order when a slow line makes the clocks look apart", () => {
    // Three seconds on its way, which look like three seconds ahead.
    const first = putting<string>({}, { bed: "dark" }, 0);
    const again = putting(first, { bed: "lit" }, 1000);
    const box = inOrder(again, waitingIn(first), 3000);
    // The second one takes no time at all.
    expect(madeAt(box.bed, 0, 6000) > madeAt(first.bed, 3000, 3000)).toBe(true);
    // One that is still the same keeps its time.
    expect(inOrder(first, waitingIn(first), 3000)).toEqual(first);
  });

  it("shows over a page only what that page can't know", () => {
    const box: Box<string> = {
      waits: { value: "waits", at: 1 },
      older: { value: "older", at: 1, saved: iso(1000) },
      newer: { value: "newer", at: 1, saved: iso(3000) },
    };
    expect(newsFor(box, iso(2000))).toEqual(["waits", "newer"]);
  });

  it("leaves out what it can't make sense of", () => {
    const good = { value: "dark", at: 5 };
    const text = JSON.stringify({
      good,
      noTime: { value: "dark" },
      badTime: { ...good, saved: "soon" },
      badValue: { value: 7, at: 5 },
      nothing: null,
    });
    expect(readBox(text, isText)).toEqual({ good });
    expect(readBox("{", isText)).toEqual({});
  });
});
