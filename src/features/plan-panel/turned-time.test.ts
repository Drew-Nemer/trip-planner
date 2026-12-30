import { expect, test, vi } from "vitest";
import { turnedTime } from "./turned-time";

const hour = (to: number) => (now: number) => to * 60 + (now % 60);
const minutes = (to: number) => (now: number) => Math.floor(now / 60) * 60 + to;
const ELEVEN = 11 * 60;

test("a refused hour is gone when the minutes are turned", async () => {
  // Brunch from 10 to 11 can't end at 10.
  const keep = vi.fn(async (to: number) => to > 10 * 60);
  const ends = turnedTime(ELEVEN);
  expect(await ends.turn(hour(10), keep)).toBe(false);
  await ends.turn(minutes(15), keep);
  expect(keep).toHaveBeenLastCalledWith(ELEVEN + 15);
});

test("two columns that rest together both count", async () => {
  const keep = vi.fn(async () => true);
  const ends = turnedTime(ELEVEN);
  await Promise.all([ends.turn(hour(12), keep), ends.turn(minutes(30), keep)]);
  expect(keep).toHaveBeenLastCalledWith(12 * 60 + 30);
});

test("a change made elsewhere is where the next turn starts", async () => {
  const keep = vi.fn(async () => true);
  const ends = turnedTime(ELEVEN);
  ends.show(14 * 60);
  await ends.turn(minutes(45), keep);
  expect(keep).toHaveBeenLastCalledWith(14 * 60 + 45);
});
