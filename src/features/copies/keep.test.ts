import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { isCopyDue, keepDailyCopy } from "./keep";

const taken = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: () => ({ rpc: () => ({ abortSignal: taken }) }),
}));

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-01-01T12:00:00Z") });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.useRealTimers());

test("a household needs one copy a day", async () => {
  taken.mockResolvedValue({ error: null });
  expect(isCopyDue("one")).toBe(true);
  await keepDailyCopy("one");
  expect(isCopyDue("one")).toBe(false);
  expect(isCopyDue("another")).toBe(true);
  vi.setSystemTime(new Date("2027-01-01T23:59:00Z"));
  expect(isCopyDue("one")).toBe(false);
  vi.setSystemTime(new Date("2027-01-02T00:00:00Z"));
  expect(isCopyDue("one")).toBe(true);
});

test("a copy that failed is tried again a little later", async () => {
  taken.mockResolvedValue({ error: { message: "no such function" } });
  await keepDailyCopy("two");
  expect(isCopyDue("two")).toBe(false);
  vi.advanceTimersByTime(10 * 60_000);
  expect(isCopyDue("two")).toBe(true);
  taken.mockRejectedValue(new Error("too slow"));
  await keepDailyCopy("two");
  vi.advanceTimersByTime(10 * 60_000);
  expect(isCopyDue("two")).toBe(true);
});
