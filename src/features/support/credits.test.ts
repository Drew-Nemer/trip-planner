import { expect, test, vi } from "vitest";
import { readCredits } from "./credits";

vi.mock("server-only", () => ({}));

test("every borrowed project is named with its copyright", () => {
  const { credits, license } = readCredits();
  expect(credits.length).toBeGreaterThan(5);
  for (const { project, copyright, used } of credits) {
    expect(project).not.toBe("");
    expect(copyright).toMatch(/copyright/i);
    expect(used).not.toBe("");
  }
  expect(license).toContain("Permission is hereby granted");
});
