import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeApi } from "@/lib/fake-api";
import type { PlanChange } from "./change-plan";
import { plan, TRIP } from "./test-plans";

const locateTrip = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  refresh: () => {},
  io: async () => {},
  cacheLife: () => {},
  cacheTag: () => {},
}));
vi.mock("next/server", () => ({ after: (job: () => void) => job() }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
  headers: async () => new Headers(),
}));
vi.mock("@/features/travel/locate-trip", () => ({ locateTrip }));

const [TRIP_ID, SPACE, MUSEUM] = [1, 2, 3].map(
  (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
);

/** Changes a museum that is in the morning, with no hour. */
async function change(wanted: PlanChange) {
  const museum = plan({
    title: "Museum",
    id: MUSEUM,
    trip_id: TRIP_ID,
    space_id: SPACE,
    place_at: 540,
  });
  fakeApi(({ did, body }) => {
    if (did === "GET trips") {
      return [{ ...TRIP, id: TRIP_ID, space_id: SPACE }];
    }
    if (!did.endsWith(" activities")) return [];
    return [did === "PATCH activities" ? Object.assign(museum, body) : museum];
  });
  const { changePlan } = await import("./change-actions");
  return changePlan("key", MUSEUM, wanted);
}

describe("the drives of a trip", () => {
  beforeEach(() => locateTrip.mockClear());

  it("are looked up again when a plan goes to the evening", async () => {
    // It is reached from another plan now, and so is the one after it.
    expect(await change({ start_time: null, place_at: 1200 })).toMatchObject({
      ok: true,
      before: [{ was: { place_at: 540 }, is: { place_at: 1200 } }],
    });
    expect(locateTrip).toHaveBeenCalledWith("key", TRIP_ID);
  });

  it("are left alone when only the note changed", async () => {
    expect(await change({ notes: "Closed on Mondays" })).toMatchObject({
      ok: true,
    });
    expect(locateTrip).not.toHaveBeenCalled();
  });
});
