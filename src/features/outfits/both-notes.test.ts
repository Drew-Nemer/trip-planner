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

  it("keeps what was there once when both add to the end of it", () => {
    expect(
      bothNotes(
        "Window table",
        "Window table\nBring cash",
        "Window table\nAsk for the pasta",
      ),
    ).toBe("Window table\nAsk for the pasta\nBring cash");
    expect(
      bothNotes(
        "Window table",
        "Window table at 7",
        "Window table by the fire",
      ),
    ).toBe("Window table by the fire\nat 7");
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

  it("doesn't say twice what one already has in full", () => {
    // Typed on after a save whose answer got lost: what is saved is their own.
    const note = "Window\nBring cash and the card";
    expect(bothNotes("Window", note, "Window\nBring cash")).toBe(note);
    expect(bothNotes("Window", "Window\nBring cash", note)).toBe(note);
    // One took the end away while the other wrote on.
    expect(bothNotes("Window\nCash", "Window\nCash and card", "Window")).toBe(
      "Window\nCash and card",
    );
    // Part of a word is not that word.
    expect(bothNotes("", "Scarf", "Car")).toBe("Car\nScarf");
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
