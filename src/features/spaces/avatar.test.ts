import { describe, expect, it } from "vitest";
import { figureOf, freshHair } from "./avatar";

describe("freshHair", () => {
  it("gives everyone added by name their own look", () => {
    const hair = [figureOf(null).hair];
    for (let person = 0; person < 6; person++) hair.push(freshHair(hair));
    const looks = hair.map(({ style, color }) => `${style} ${color}`);
    expect(new Set(looks).size).toBe(7);
  });

  it("still has one for a crowd", () => {
    const crowd = Array.from({ length: 30 }, () => figureOf(null).hair);
    expect(freshHair(crowd).style).toBeTruthy();
  });
});
