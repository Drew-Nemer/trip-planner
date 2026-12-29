import { describe, expect, it } from "vitest";
import { whoseLook } from "./whose-look";

const people = [
  { id: "maya", name: "Maya" },
  { id: "sam", name: "Sam" },
];
const looks = [
  { id: "ski", person_id: "sam" },
  { id: "dinner", person_id: "maya" },
];
const dinner = { title: "Dinner", goers: null };
const whose = (over: Partial<Parameters<typeof whoseLook>[0]>) =>
  whoseLook({ plan: dinner, people, looks, worn: [], ...over });

describe("whoseLook", () => {
  it("is whoever was on screen last", () => {
    expect(whose({ asked: "sam" })).toBe("sam");
    expect(whose({ asked: "someone deleted" })).toBe("maya");
  });

  it("is someone who goes, whoever was on screen", () => {
    const kayaks = { title: "Sam: kayaks", goers: null };
    expect(whose({ plan: kayaks, asked: "maya" })).toBe("sam");
    const lesson = { title: "Lesson", goers: ["sam"] };
    expect(whose({ plan: lesson, asked: "maya" })).toBe("sam");
  });

  it("is the one who has nothing for it yet", () => {
    expect(whose({ worn: ["dinner"], asked: "maya" })).toBe("sam");
    expect(whose({ worn: ["dinner", "ski"], asked: "maya" })).toBe("maya");
  });

  it("is someone who dresses here at all, before someone who never does", () => {
    expect(whose({ looks: [looks[0]] })).toBe("sam");
  });

  it("is nobody in particular without people", () => {
    expect(whose({ people: [] })).toBeNull();
  });
});
