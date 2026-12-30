import { describe, expect, it } from "vitest";
import { notePieces } from "./note-pieces";

const linksIn = (note: string) =>
  notePieces(note).flatMap(({ text, href }) => (href ? [[text, href]] : []));

describe("notePieces", () => {
  it("finds web addresses, without the end of the sentence", () => {
    expect(
      linksIn("Skis: https://example.com/hire?size=39. Ask first"),
    ).toEqual([
      ["https://example.com/hire?size=39", "https://example.com/hire?size=39"],
    ]);
    expect(linksIn("(see www.example.com)")).toEqual([
      ["www.example.com", "https://www.example.com"],
    ]);
  });

  it("finds phone numbers", () => {
    expect(
      linksIn("Taxi: (802) 555-0100 or 802-555-0101, desk 1-800-555-0102"),
    ).toEqual([
      ["(802) 555-0100", "tel:8025550100"],
      ["802-555-0101", "tel:8025550101"],
      ["1-800-555-0102", "tel:18005550102"],
    ]);
  });

  it("leaves other numbers alone", () => {
    expect(
      linksIn("Door 4471, 6:22 and 6:52 AM, booking 8025550100123"),
    ).toEqual([]);
    expect(linksIn("Flight 802-555-01001, 2027-01-02")).toEqual([]);
  });

  it("keeps every letter in its place", () => {
    const note = "One\nTwo https://example.com, (802) 555-0100!\n";
    expect(
      notePieces(note)
        .map(({ text }) => text)
        .join(""),
    ).toBe(note);
    expect(notePieces("")).toEqual([]);
  });
});
