import { expect, it } from "vitest";
import { goesOn, isSameWords } from "./same-words";

const SAID = "yoga at 8 and brunch at 11 Saturday";

it("knows the words again that a phone tidied up", () => {
  expect(isSameWords(SAID, "Yoga at 8, and brunch at 11 Saturday.")).toBe(true);
  expect(isSameWords(SAID, "yoga at 8 and brunch at 10 Saturday")).toBe(false);
});

it("knows when more was said", () => {
  expect(goesOn(SAID, "Yoga at 8 and brunch at 11 Saturday. Then a nap")).toBe(
    true,
  );
  expect(goesOn(SAID, "yoga at 9")).toBe(false);
});
