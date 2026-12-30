import { describe, expect, it } from "vitest";
import { clearOf } from "./toast-place";

// On a phone the head of the page is 76 down, and the notice 58 high.
const notice = { top: 76, height: 58 };

describe("clearOf", () => {
  it("leaves the notice where it is above a low panel", () => {
    expect(clearOf(206, notice)).toBeNull();
    expect(clearOf(144, notice)).toBeNull();
  });

  it("moves it up when there is just room above the panel", () => {
    expect(clearOf(120, notice)).toBe(52);
    expect(clearOf(80, notice)).toBe(12);
  });

  it("puts it under the buttons of a panel as high as the screen", () => {
    expect(clearOf(40, notice)).toBe(106);
  });
});
