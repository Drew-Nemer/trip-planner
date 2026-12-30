import { expect, it } from "vitest";
import { parseQuickAdd } from "./quick-add";
import { SOUVENIRS } from "./souvenirs";
import { fileItem } from "./words";

it("is saved as one thing, under the name that was tapped", () => {
  for (const name of SOUVENIRS) {
    const things = parseQuickAdd(name);
    expect(things.map((thing) => [thing.name, thing.quantity])).toEqual([
      [name, 1],
    ]);
  }
});

it("only takes the T-shirt for clothes", () => {
  const clothes = SOUVENIRS.filter(
    (name) => fileItem(name).category === "clothing",
  );
  expect(clothes).toEqual(["T-shirt"]);
});
