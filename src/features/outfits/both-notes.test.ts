import { describe, expect, it } from "vitest";
import { bothNotes } from "./both-notes";

describe("bothNotes", () => {
  it.each([
    ["only one of them wrote", "Low bun", "Low bun, red lip", "Low bun"],
    ["they wrote the same", "", "Red lip", "Red lip"],
  ])("is what was typed when %s", (_, was, mine, saved) => {
    expect(bothNotes(was, mine, saved)).toBe(mine);
  });

  it("keeps two first notes, one under the other", () => {
    expect(bothNotes("", "Bring the boots", "Braids and SPF")).toBe(
      "Braids and SPF\nBring the boots",
    );
  });

  it("puts changes in different places into one note", () => {
    expect(
      bothNotes(
        "Low bun, red lip, gold hoops",
        "Low bun, red lip, silver hoops",
        "High bun, red lip, gold hoops",
      ),
    ).toBe("High bun, red lip, silver hoops");
  });

  it("loses no words where both wrote in the same spot", () => {
    const note = bothNotes("Low bun", "Low braid", "Low bun with a ribbon");
    expect(note).toContain("Low bun with a ribbon");
    expect(note).toContain("Low braid");
  });

  it("lets an emptied note not take the other's words along", () => {
    expect(bothNotes("Low bun", "", "Low bun, red lip")).toBe(
      "Low bun, red lip",
    );
    expect(bothNotes("Low bun", "Low bun, red lip", "")).toBe(
      "Low bun, red lip",
    );
  });

  it("changes nothing when nothing was typed", () => {
    expect(bothNotes("Low bun", "Low bun", "High bun")).toBe("High bun");
  });
});
