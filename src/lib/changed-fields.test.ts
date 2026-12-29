import { describe, expect, it } from "vitest";
import { z } from "zod";
import { CHANGED_FIELDS, differing } from "./changed-fields";
import { parseForm } from "./forms";

const form = (fields: [string, string][]) => {
  const data = new FormData();
  for (const [name, value] of fields) data.append(name, value);
  return data;
};

describe("differing", () => {
  it("names what was changed, ticked, unticked or picked", () => {
    const before = form([
      ["title", "Lunch"],
      ["location", ""],
      ["ready", "on"],
      ["plans", "a"],
    ]);
    const now = form([
      ["title", " Lunch "],
      ["location", "12 Church St"],
      ["plans", "a"],
      ["plans", "b"],
    ]);
    expect(differing(before, now)).toEqual(["location", "ready", "plans"]);
  });
});

describe("parseForm", () => {
  const plan = z.object({ title: z.string(), location: z.string() });
  const sent: [string, string][] = [
    ["title", "Late lunch"],
    ["location", ""],
  ];

  it("hands over only the changed fields as changes", () => {
    const parsed = parseForm(plan, form([...sent, [CHANGED_FIELDS, "title"]]));
    if ("failure" in parsed) throw new Error("should parse");
    expect(parsed.changes).toEqual({ title: "Late lunch" });
    expect(parsed.data).toEqual({ title: "Late lunch", location: "" });
    expect(parsed.changed("location")).toBe(false);
  });

  it("has no changes when nothing was touched", () => {
    const parsed = parseForm(plan, form([...sent, [CHANGED_FIELDS, ""]]));
    if ("failure" in parsed) throw new Error("should parse");
    expect(parsed.changes).toBeNull();
  });

  it("takes every field from a form that doesn't say what changed", () => {
    const parsed = parseForm(plan, form(sent));
    if ("failure" in parsed) throw new Error("should parse");
    expect(parsed.changes).toEqual({ title: "Late lunch", location: "" });
  });
});
