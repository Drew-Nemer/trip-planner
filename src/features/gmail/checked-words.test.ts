import { describe, expect, it } from "vitest";
import { checkedWords } from "./checked-words";

describe("checkedWords", () => {
  it("has the time today, and the day after that", () => {
    const at = "2026-12-30T17:40";
    expect(checkedWords(at, "2026-12-30")).toBe("Checked 5:40 PM");
    expect(checkedWords(at, "2026-12-31")).toBe("Checked yesterday");
    expect(checkedWords(at, "2027-01-02")).toBe("Checked Dec 30");
  });

  it("says nothing before the first check, or about what it can't read", () => {
    expect(checkedWords(null, "2026-12-30")).toBeNull();
    expect(checkedWords("yesterday", "2026-12-30")).toBeNull();
  });
});
