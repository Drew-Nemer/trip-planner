import { expect, it } from "vitest";
import { quoted } from "./use-kept";

it("quotes her words in a notice, and shortens long ones", () => {
  expect(quoted(" lunch Monday 1pm ")).toBe("“lunch Monday 1pm”");
  expect(quoted(`dinner with ${"everyone ".repeat(9)}`)).toBe(
    "“dinner with everyone everyone everyone e…”",
  );
});

it("has other words for what was tapped, not typed", () => {
  expect(quoted("", "your outfit")).toBe("your outfit");
  expect(quoted(" ")).toBe("That");
});
