import { expect, test } from "vitest";
import { feedbackText } from "./feedback";

test("feedback carries the words and the version, nothing else", () => {
  expect(feedbackText(" The tick is late. ", "a50eaac1234")).toBe(
    "The tick is late.\n\nTripkit, version a50eaac",
  );
});
