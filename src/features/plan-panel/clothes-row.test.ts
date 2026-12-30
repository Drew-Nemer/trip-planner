import { describe, expect, it } from "vitest";
import { rowOf } from "./clothes-row";

const worn = (packed: string, all = "abcdefgh") =>
  [...all].map((id) => ({ id, packed: packed.includes(id) }));
const ids = (row: { id: string }[]) => row.map(({ id }) => id).join("");

describe("the row of clothes on a plan", () => {
  it("shows all of them when they fit", () => {
    const six = worn("ac", "abcdef");
    expect(ids(rowOf(six, six))).toBe("abcdef");
  });

  it("starts with what is still to pack when there are more", () => {
    const opened = worn("ab");
    expect(ids(rowOf(opened, opened))).toBe("cdefg");
  });

  it("stays as it was while one after the other is packed", () => {
    const opened = worn("ab");
    expect(ids(rowOf(worn("abc"), opened))).toBe("cdefg");
    expect(ids(rowOf(worn("abcdefg"), opened))).toBe("cdefg");
  });

  it("shows a piece that was added since", () => {
    expect(ids(rowOf(worn("ab", "abxcdefgh"), worn("ab")))).toBe("xcdef");
  });
});
