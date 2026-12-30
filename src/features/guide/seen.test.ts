import { describe, expect, it } from "vitest";
import { countShown, hasSeen, markSeen } from "./seen";

function fakeStore(initial: Record<string, string> = {}) {
  const kept = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  };
}

describe("what the guide remembers", () => {
  it("has seen nothing to begin with", () => {
    expect(hasSeen("tour", fakeStore())).toBe(false);
  });

  it("remembers each thing once it is marked", () => {
    const store = fakeStore();
    markSeen("tour", store);
    markSeen("tour", store);
    markSeen("dressing", store);
    expect(hasSeen("tour", store)).toBe(true);
    expect(hasSeen("dressing", store)).toBe(true);
    expect(store.getItem("guide-seen")).toBe('["tour","dressing"]');
  });

  it("has seen a line of help once it was there three times", () => {
    const store = fakeStore();
    const seen = [1, 2, 3].map(() => {
      countShown("move", store);
      return hasSeen("move", store);
    });
    expect(seen).toEqual([false, false, true]);
  });

  it("starts afresh when what was kept cannot be read", () => {
    expect(hasSeen("tour", fakeStore({ "guide-seen": "{oops" }))).toBe(false);
    expect(hasSeen("tour", fakeStore({ "guide-seen": '"tour"' }))).toBe(false);
  });

  it("carries on when the device refuses to keep anything", () => {
    const refusing = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(hasSeen("tour", refusing)).toBe(false);
    expect(() => markSeen("tour", refusing)).not.toThrow();
  });
});
