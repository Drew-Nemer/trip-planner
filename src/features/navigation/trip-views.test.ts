import { describe, expect, it } from "vitest";
import { isTripView, tripHref } from "./trip-views";

const open = (last: string | null) => tripHref("key", "trip", last);

describe("tripHref", () => {
  it("opens the first view until one has been used", () => {
    expect(open(null)).toBe("/s/key/t/trip/overview");
  });

  it("opens the view used last", () => {
    expect(open("list")).toBe("/s/key/t/trip");
    expect(open("board")).toBe("/s/key/t/trip/board");
  });

  it("keeps how many days the calendar showed", () => {
    expect(open("calendar")).toBe("/s/key/t/trip/schedule");
    expect(open("calendar:week")).toBe("/s/key/t/trip/schedule?view=week");
  });

  it("starts afresh from anything it does not know", () => {
    expect(open("gone")).toBe("/s/key/t/trip/overview");
    expect(open("toString")).toBe("/s/key/t/trip/overview");
    expect(open("calendar:a&b=c")).toBe("/s/key/t/trip/schedule");
  });
});

describe("isTripView", () => {
  const at = (path: string) =>
    isTripView(`/s/key/t/trip${path}`, "key", "trip");

  it("knows the views from the other areas", () => {
    expect(["", "/schedule", "/board", "/overview"].every(at)).toBe(true);
    expect(["/outfits", "/packing", "/todos"].some(at)).toBe(false);
  });
});
