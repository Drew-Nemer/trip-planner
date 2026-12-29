import { beforeEach, expect, it, vi } from "vitest";
import type { PackingItem } from "@/lib/database.types";
import type { BagOnTrip } from "./bags";

const saves = vi.hoisted(() => ({
  moveItems: vi.fn(async () => {}),
  restoreItems: vi.fn(async () => {}),
}));
vi.mock("./actions", () => saves);
vi.mock("@/components/save-failed", () => ({
  withSignal: (save: () => Promise<unknown>) => save(),
}));

const { intoSureBag } = await import("./into-sure-bag");

const bag = (id: string) =>
  ({ id, kind: "suitcase", person_id: null, inside: null }) as BagOnTrip;
const boots = {
  id: "boots",
  name: "Boots",
  person_id: null,
  bag_id: null,
} as PackingItem;
const pack = (...bags: string[]) =>
  intoSureBag("key", "trip", { item: boots, bags: bags.map(bag) });

beforeEach(() => vi.clearAllMocks());

it("puts a thing in the only bag, and takes it out again", async () => {
  const takeOut = await pack("red");
  expect(saves.moveItems).toHaveBeenCalledOnce();
  await takeOut?.();
  expect(saves.restoreItems).toHaveBeenCalledOnce();
});

it("leaves it alone when two bags could be meant", async () => {
  expect(await pack("red", "blue")).toBeNull();
  expect(saves.moveItems).not.toHaveBeenCalled();
});

it("does not take out what was packed once more since", async () => {
  const takeOut = await pack("red");
  await pack("red");
  await takeOut?.();
  expect(saves.restoreItems).not.toHaveBeenCalled();
});
