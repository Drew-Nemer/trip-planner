import { afterEach, describe, expect, it, vi } from "vitest";

const LIST = "https://app.test/s/key/t/trip";

/** A page as it is just after loading, with what the last one left behind. */
async function pageAfter(type: string, loaded = LIST, here = LIST) {
  vi.resetModules();
  const kept = new Map([["day-list-height:trip", "3200"]]);
  const storage = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
    removeItem: (key: string) => kept.delete(key),
  };
  vi.stubGlobal("window", {
    location: { href: here },
    sessionStorage: storage,
  });
  vi.stubGlobal("sessionStorage", storage);
  vi.spyOn(performance, "getEntriesByType").mockReturnValue([
    { type, name: loaded } as unknown as PerformanceEntry,
  ]);
  return import("./came-back");
}

describe("heightBefore", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    ["reload", 3200],
    ["back_forward", 3200],
    ["navigate", 0],
  ])("after a %s is %i", async (type, height) => {
    const { heightBefore } = await pageAfter(type);
    expect(heightBefore("trip")).toBe(height);
  });

  it("is only for the first list the page shows", async () => {
    const { heightBefore } = await pageAfter("reload");
    heightBefore("other");
    expect(heightBefore("trip")).toBe(0);
  });

  it("is not for a list opened from another page that was reloaded", async () => {
    const { heightBefore } = await pageAfter("reload", `${LIST}/packing`);
    expect(heightBefore("trip")).toBe(0);
  });
});
