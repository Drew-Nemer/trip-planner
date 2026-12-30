import { describe, expect, it } from "vitest";
import { packLines, unpackLines } from "./kept-lines";

const kept = (text: string) => ({ text });

describe("the lines typed in the add panel", () => {
  it("come back each under its own picture, on the one that was open", () => {
    const text = packLines("todo", {
      plan: "Dinner at 7",
      todo: "Call",
      look: " ",
    });
    expect(unpackLines(kept(text))).toEqual({
      adds: "todo",
      lines: { plan: "Dinner at 7", todo: "Call" },
    });
  });

  it("know the day they were sent for", () => {
    const text = packLines("plan", { plan: "Dinner at 7" }, "2027-06-14");
    expect(unpackLines({ text }).day).toBe("2027-06-14");
  });

  it("are nothing to keep while nothing is typed", () => {
    expect(packLines("plan", { plan: "", pack: " " })).toBe("");
  });

  it("start empty when there is nothing to read", () => {
    expect(unpackLines(null)).toEqual({ adds: "plan", lines: {} });
    expect(unpackLines(kept("7"))).toEqual({ adds: "plan", lines: {} });
  });
});
