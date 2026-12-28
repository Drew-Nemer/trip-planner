import { describe, expect, it } from "vitest";
import { parseQuickActivity } from "./quick-add";

describe("parseQuickActivity", () => {
  it("reads a time and a kind of plan from one line", () => {
    expect(parseQuickActivity("Dinner 7:30pm")).toMatchObject({
      title: "Dinner",
      category: "food",
      status: "planned",
      start_time: "19:30",
    });
    expect(parseQuickActivity("drive to Stowe 9am")).toMatchObject({
      category: "travel",
      start_time: "09:00",
    });
  });

  it("treats a question mark or 'maybe' as an undecided plan", () => {
    expect(parseQuickActivity("sushi?")).toMatchObject({
      title: "Sushi",
      status: "idea",
      category: "food",
    });
    expect(parseQuickActivity("maybe pizza")).toMatchObject({
      title: "Pizza",
      status: "idea",
      category: "food",
    });
  });

  it("recognizes places to stay and photo spots", () => {
    expect(parseQuickActivity("Check in at the inn 3pm")?.category).toBe(
      "lodging",
    );
    expect(parseQuickActivity("Photos at the covered bridge")?.category).toBe(
      "photo",
    );
  });

  it("needs nothing but a name", () => {
    expect(parseQuickActivity("Skiing")).toMatchObject({
      title: "Skiing",
      category: "activity",
      start_time: null,
    });
    expect(parseQuickActivity("   ")).toBeNull();
  });
});
