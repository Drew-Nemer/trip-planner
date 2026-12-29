import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { describe, expect, test } from "vitest";
import { copiesOf, latestHref, savedHref } from "./saved-copy";

const TRIP = "/s/k/t/1";
/** The half of the service worker that saves pages, without a browser. */
function theWorker() {
  const worker = createContext({ setTimeout, AbortController });
  runInContext("var self = globalThis", worker);
  runInContext(readFileSync("public/offline-sw.js", "utf8"), worker);
  return worker;
}

const copies = (path: string, search = "") =>
  copiesOf(path, new URLSearchParams(search));

describe("what is looked for when a page is asked for", () => {
  test("a bag is kept as a page of its own, how it is shown is not", () => {
    expect(copies(`${TRIP}/packing`, "view=open&bag=b1&pile=wear")).toEqual([
      `${TRIP}/packing?bag=b1`,
      `${TRIP}/packing`,
    ]);
  });

  test("the calendar goes to its day by itself", () => {
    expect(copies(`${TRIP}/schedule`, "day=2027-01-02&days=3")).toEqual([
      `${TRIP}/schedule?days=3`,
      `${TRIP}/schedule`,
    ]);
  });

  test("a look is the same page whichever day it was opened from", () => {
    expect(copies(`${TRIP}/outfits`, "look=abc&day=2027-01-01")).toEqual([
      `${TRIP}/outfits?look=abc`,
      `${TRIP}/outfits`,
    ]);
  });

  test("all days of the wardrobe stand in for one", () => {
    expect(copies(`${TRIP}/outfits`, "who=p1&day=2027-01-01")).toEqual([
      `${TRIP}/outfits?who=p1&days=all`,
      `${TRIP}/outfits?who=p1`,
      `${TRIP}/outfits`,
    ]);
  });

  test("the path finds its day by itself", () => {
    expect(copies(TRIP, "day=2027-01-01&show=food")).toEqual([TRIP]);
  });

  test("the worker looks for the same", () => {
    const worker = theWorker();
    worker.URLSearchParams = URLSearchParams;
    for (const [path, search] of [
      [`${TRIP}/packing`, "view=open&bag=b1"],
      [`${TRIP}/schedule`, "day=2027-01-02&days=3"],
      [`${TRIP}/schedule`, "days=&from=2027-01-02"],
      [`${TRIP}/leaving`, "from=packing&day=2027-01-02"],
      [`${TRIP}/outfits`, "look=a%20b&day=2027-01-01"],
      [`${TRIP}/outfits`, "view=carousel&who=p1&at=2027-01-01"],
      [`${TRIP}/outfits`, "who=p1&day=2027-01-01&at=x"],
      [`${TRIP}/outfits`, "day=2027-01-01"],
      [TRIP, "day=2027-01-01&days=3"],
      ["/s/k", "deleted=1"],
      ["/s/k/profile", "trip=1"],
    ]) {
      worker.url = {
        pathname: path,
        searchParams: new URLSearchParams(search),
      };
      expect([...runInContext("copiesOf(url)", worker)]).toEqual(
        copies(path, search),
      );
    }
  });
});

test("asking for the copy keeps the day in the address, there and back", () => {
  const page = `${TRIP}/schedule`;
  const asked = savedHref(page, new URLSearchParams("days=3&day=2027-01-02"));
  expect(asked).toBe(`${page}?days=3&day=2027-01-02&saved=1`);
  const { searchParams } = new URL(asked, "https://trip.test");
  expect(latestHref(page, searchParams)).toBe(`${page}?days=3&day=2027-01-02`);
  expect(latestHref(page, new URLSearchParams("saved"))).toBe(page);
});

test("the worker reads every stamp there can be from a page", () => {
  const worker = theWorker();
  worker.html = String.raw`self.x.push([1,"[\"$\",{\"stamp\":\"a-B_9\"}]"])`;
  expect(runInContext("stampIn(html)", worker)).toBe("a-B_9");
});
