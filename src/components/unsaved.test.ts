import { describe, expect, it } from "vitest";
import { saidBy } from "./unsaved";

describe("what a field says", () => {
  it("is its words, without spaces around them", () => {
    expect(saidBy({ type: "text", value: " Wool socks " })).toBe("Wool socks");
    expect(saidBy({ type: "select-one", value: "clothing" })).toBe("clothing");
  });

  it("is the tick of a box, not what the box stands for", () => {
    expect(saidBy({ type: "checkbox", value: "on", checked: false })).toBe(
      "false",
    );
    expect(saidBy({ type: "radio", value: "maya", checked: true })).toBe(
      "true",
    );
  });
});
