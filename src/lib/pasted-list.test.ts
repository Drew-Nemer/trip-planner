import { describe, expect, it } from "vitest";
import { parseQuickAdd } from "@/features/packing/quick-add";
import { readPastedList } from "./pasted-list";

describe("a pasted list", () => {
  it("reads one thing per line", () => {
    expect(readPastedList("Socks\nCharger\n\nPassport\n")).toEqual([
      "Socks",
      "Charger",
      "Passport",
    ]);
  });

  it("drops bullets, tick boxes and numbers", () => {
    const lists = [
      "- Socks\n- Charger",
      "• Socks\r\n• Charger",
      "* [ ] Socks\n* [x] Charger",
      "- [ ] Socks\n- [X] Charger",
      "☐ Socks\n☑ Charger",
      "✔️ Socks\n✅ Charger",
      "1. Socks\n2. Charger",
      "1) Socks\n2) Charger",
      "◦\tSocks\n◦\tCharger",
    ];
    for (const list of lists) {
      expect(readPastedList(list), list).toEqual(["Socks", "Charger"]);
    }
  });

  it("keeps how many, and words that only look like a mark", () => {
    expect(
      readPastedList("3 socks\n2x jeans\n3.5 oz bottle\nT-shirt\n+1 dress"),
    ).toEqual(["3 socks", "2x jeans", "3.5 oz bottle", "T-shirt", "1 dress"]);
  });

  it("leaves headings out", () => {
    expect(
      readPastedList(
        "# Vermont\nClothes:\n- Socks\n**Bathroom**\n- Toothbrush",
      ),
    ).toEqual(["Socks", "Toothbrush"]);
  });

  it("lists nothing twice", () => {
    expect(readPastedList("Socks\nsocks\nCharger")).toEqual([
      "Socks",
      "Charger",
    ]);
  });

  it("is not a list when it is one line, one thing or running text", () => {
    expect(readPastedList("Socks, charger, passport")).toBeNull();
    expect(readPastedList("Packing:\nSocks")).toBeNull();
    expect(readPastedList("")).toBeNull();
    expect(
      readPastedList(
        "Thank you for your booking.\nYour table for two at Harrison's is confirmed for Friday, January 1 at 6:45 PM. We look forward to it.",
      ),
    ).toBeNull();
    expect(readPastedList("a\n".repeat(400))).toBeNull();
  });

  it("goes on into the packing list as it is", () => {
    const lines = readPastedList("- [ ] 3 socks\n- [ ] charger") ?? [];
    expect(parseQuickAdd(lines.join("\n"))).toEqual([
      { name: "Socks", quantity: 3 },
      { name: "Charger", quantity: 1 },
    ]);
  });
});
