import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { describe, expect, test } from "vitest";
import { copiesOf, keptAs, savedHref } from "./saved-copy";

const TRIP = "/s/k/t/1";
const copies = (path: string, search = "") =>
  copiesOf(path, new URLSearchParams(search));

describe("what is looked for when a page is asked for", () => {
  test("a bag is kept as a page of its own, how it is shown is not", () => {
    expect(copies(`${TRIP}/packing`, "view=open&bag=b1&pile=wear")).toEqual([
      `${TRIP}/packing?bag=b1`,
      `${TRIP}/packing`,
    ]);
  });

  test("a calendar day falls back to the plainer calendar", () => {
    expect(copies(`${TRIP}/schedule`, "day=2027-01-02&days=3")).toEqual([
      `${TRIP}/schedule?days=3&day=2027-01-02`,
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

  test("the path finds its day by itself", () => {
    expect(copies(TRIP, "day=2027-01-01&show=food")).toEqual([TRIP]);
  });

  test("the worker looks for the same", () => {
    const worker = createContext({ setTimeout, AbortController });
    runInContext("var self = globalThis", worker);
    runInContext(readFileSync("public/offline-sw.js", "utf8"), worker);
    worker.URLSearchParams = URLSearchParams;
    for (const [path, search] of [
      [`${TRIP}/packing`, "view=open&bag=b1"],
      [`${TRIP}/schedule`, "day=2027-01-02&days=3"],
      [`${TRIP}/schedule`, "days=&from=2027-01-02"],
      [`${TRIP}/leaving`, "from=packing&day=2027-01-02"],
      [`${TRIP}/outfits`, "look=a%20b&day=2027-01-01"],
      [`${TRIP}/outfits`, "view=carousel&who=p1&at=2027-01-01"],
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

test("asking for the copy keeps the look in the address", () => {
  const kept = (search: string) =>
    keptAs(`${TRIP}/outfits`, new URLSearchParams(search));
  expect(savedHref(kept(""))).toBe(`${TRIP}/outfits?saved`);
  expect(savedHref(kept("look=abc"))).toBe(`${TRIP}/outfits?look=abc&saved`);
});
