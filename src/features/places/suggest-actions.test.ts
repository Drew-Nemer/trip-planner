import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Activity } from "@/lib/database.types";
import { suggestPlaces } from "./suggest-actions";

vi.mock("server-only", () => ({}));
const getGround = vi.hoisted(() => vi.fn());
vi.mock("@/features/travel/queries", () => ({ getGround }));
const getSkyPlace = vi.hoisted(() => vi.fn());
vi.mock("@/features/weather/forecast", () => ({ getSkyPlace }));
vi.mock("./nearby", () => ({
  roughly: (point: unknown) => point,
  ofKind: async () => [],
  byName: async () => [],
}));

const FRI = "2027-01-01";
const SUN = "2027-01-03";

const stay = (over: Partial<Activity>) =>
  ({
    id: "stay",
    title: "Mountain inn in Stowe",
    category: "lodging",
    status: "booked",
    day: FRI,
    end_day: SUN,
    start_time: "15:00:00",
    end_time: "11:00:00",
    location: null,
    lat: null,
    lon: null,
    ...over,
  }) as Activity;

/** Where the map was asked around, on a trip that names a whole state. */
async function askedAround(plans: Activity[], town = "Vermont") {
  getGround.mockResolvedValue({ ground: { plans, townOn: () => town } });
  await suggestPlaces("key", "trip", {
    title: "Ski lesson",
    category: "activity",
    day: FRI,
    at: 17 * 60,
  });
  return getSkyPlace.mock.calls[0]?.[0];
}

describe("where places are looked for", () => {
  beforeEach(() => {
    getSkyPlace.mockReset().mockResolvedValue(null);
  });

  it("takes the town from a stay without an address, not the state", async () => {
    expect(await askedAround([stay({})])).toBe("Stowe, Vermont");
  });

  it("goes by the stay of that night when there are two", async () => {
    const before = stay({
      id: "before",
      title: "Inn in Burlington",
      day: "2026-12-30",
      end_day: FRI,
    });
    expect(await askedAround([before, stay({})])).toBe("Stowe, Vermont");
  });

  it("keeps to what the trip says when nothing names a town", async () => {
    expect(await askedAround([stay({ title: "Our cabin" })])).toBe("Vermont");
    getSkyPlace.mockClear();
    expect(await askedAround([stay({})], "Boston, MA")).toBe("Boston, MA");
  });
});
