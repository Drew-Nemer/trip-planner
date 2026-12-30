import { afterEach, beforeEach, expect, it, vi } from "vitest";

const stored = new Map<string, string>();
let sendOnce: typeof import("./send-once").sendOnce;

/** The page loaded afresh on this phone. */
async function load() {
  vi.resetModules();
  ({ sendOnce } = await import("./send-once"));
}
const COCOA = { title: "Hot chocolate", start_time: "17:00" };
const HIKE = { title: "Hike", start_time: "09:00" };
/** The save arrives, and its answer gets lost. Returns what it arrived as. */
async function lose(things: unknown[]) {
  let arrived: string[] = [];
  const save = async (ids: string[]) => {
    arrived = ids;
    throw new TypeError("Load failed");
  };
  await expect(sendOnce("trip", things, save)).rejects.toThrow("Load failed");
  return arrived;
}
const send = (things: unknown[]) =>
  sendOnce("trip", things, async (ids) => ids);

beforeEach(async () => {
  stored.clear();
  vi.useFakeTimers();
  vi.stubGlobal("location", { pathname: "/s/ours/t/trip" });
  vi.stubGlobal("localStorage", {
    getItem: (name: string) => stored.get(name) ?? null,
    setItem: (name: string, text: string) => void stored.set(name, text),
    removeItem: (name: string) => void stored.delete(name),
    key: (at: number) => [...stored.keys()][at] ?? null,
    get length() {
      return stored.size;
    },
  });
  await load();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("sends the same thing again under the id it had, also after a reload", async () => {
  const first = await lose([COCOA]);
  expect(await lose([COCOA])).toEqual(first);
  await load();
  expect(await send([COCOA])).toEqual(first);
});

it("takes the same thing as a new one once the first was answered", async () => {
  const first = await send([COCOA]);
  expect(await send([COCOA])).not.toEqual(first);
  expect(stored.size).toBe(0);
});

it("keeps the ids of several apart, whichever of them are sent again", async () => {
  const [cocoa, hike, cocoaToo] = await lose([COCOA, HIKE, COCOA]);
  expect(new Set([cocoa, hike, cocoaToo]).size).toBe(3);
  expect(await send([HIKE])).toEqual([hike]);
  expect(await send([COCOA, COCOA])).toEqual([cocoa, cocoaToo]);
});

it("gives what was changed before it was sent again an id of its own", async () => {
  const first = await lose([COCOA]);
  expect(await send([{ ...COCOA, start_time: "18:00" }])).not.toEqual(first);
});

it("forgets after an hour, when the same words mean something new", async () => {
  const first = await lose([COCOA]);
  vi.advanceTimersByTime(61 * 60 * 1000);
  expect(await send([COCOA])).not.toEqual(first);
});
