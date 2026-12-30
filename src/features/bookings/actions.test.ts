import { beforeEach, expect, test, vi } from "vitest";
import { saveBooking } from "./actions";

const PLAN = "11111111-1111-4111-8111-111111111111";
const TRIP = "22222222-2222-4222-8222-222222222222";

const { update, found, later, locateTrip } = vi.hoisted(() => ({
  update: vi.fn(),
  found: vi.fn(),
  later: [] as (() => unknown)[],
  locateTrip: vi.fn(),
}));
vi.mock("next/cache", () => ({ refresh: () => {} }));
vi.mock("next/server", () => ({
  after: (work: () => unknown) => later.push(work),
}));
vi.mock("@/features/travel/locate-trip", () => ({ locateTrip }));
vi.mock("@/lib/db", async () => ({
  unwrap: ({ data, error }: { data: unknown; error: Error | null }) => {
    if (error) throw error;
    return data;
  },
  db: () => ({
    from: () => ({
      update: (change: unknown) => {
        update(change);
        return { eq: () => ({ select: async () => found() }) };
      },
    }),
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  later.length = 0;
});

test("a plan that is marked as booked gets its reminders written again", async () => {
  found.mockReturnValue({ data: [{ trip_id: TRIP }], error: null });
  await saveBooking("key", PLAN, { status: "booked", confirmation: " K7 " });
  expect(update).toHaveBeenCalledWith({ status: "booked", confirmation: "K7" });
  await Promise.all(later.map((work) => work()));
  expect(locateTrip).toHaveBeenCalledWith("key", TRIP);
});

test("a booking that couldn't be saved says so", async () => {
  found.mockReturnValue({ data: null, error: new Error("no connection") });
  await expect(
    saveBooking("key", PLAN, { status: "booked", confirmation: null }),
  ).rejects.toThrow("no connection");
  expect(later).toHaveLength(0);
});
