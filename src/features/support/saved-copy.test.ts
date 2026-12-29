import { expect, test } from "vitest";
import { keptAs, savedHref } from "./saved-copy";

const kept = (path: string, search = "") =>
  keptAs(path, new URLSearchParams(search));

test("a look is kept as a page of its own, a day or a filter is not", () => {
  expect(kept("/s/k/t/1/outfits", "look=abc&day=2027-01-01")).toBe(
    "/s/k/t/1/outfits?look=abc",
  );
  expect(kept("/s/k/t/1", "day=2027-01-01&show=food")).toBe("/s/k/t/1");
});

test("asking for the copy keeps the look in the address", () => {
  expect(savedHref("/s/k/t/1")).toBe("/s/k/t/1?saved");
  expect(savedHref("/s/k/t/1/outfits?look=abc")).toBe(
    "/s/k/t/1/outfits?look=abc&saved",
  );
});
