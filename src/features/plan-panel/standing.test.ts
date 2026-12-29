import { describe, expect, it } from "vitest";
import { inFront, standing } from "./standing";

const look = (id: string, person_id: string | null, pieces = 1) => ({
  outfit: { id, person_id },
  pieces: Array.from({ length: pieces }),
});

describe("who stands in a plan's picture", () => {
  it("leaves out a look with nothing on beside one with clothes", () => {
    const maya = look("dinner", "maya");
    expect(standing([look("backup", null, 0), maya])).toEqual([maya]);
  });

  it("shows the outline while nobody is dressed", () => {
    const started = look("new", "maya", 0);
    expect(standing([started])).toEqual([started]);
  });

  it("puts the one using the app in front, unless another was picked", () => {
    const [june, maya] = [look("june", "june"), look("maya", "maya")];
    expect(inFront([june, maya], null, "maya")).toBe(maya);
    expect(inFront([june, maya], "june", "maya")).toBe(june);
  });

  it("does not take a look of nobody for theirs before they say who they are", () => {
    const [maya, spare] = [look("maya", "maya"), look("spare", null)];
    expect(inFront([maya, spare], null, null)).toBe(maya);
  });
});
