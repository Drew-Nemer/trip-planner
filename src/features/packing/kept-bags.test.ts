import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { type BoxMessage, newsFor } from "@/features/offline/box";
import type { PackingItem } from "@/lib/database.types";
import type { BagOnTrip } from "./bags";
import type { Put } from "./kept-bags";

const app = vi.fn<(message: BoxMessage<Put>) => Promise<Response>>();
const noSignal = async () => {
  throw new TypeError("Failed to fetch");
};
const hears = async () => Response.json({ saved: new Date().toISOString() });
let kept: typeof import("./kept-bags");
let intoSureBag: typeof import("./into-sure-bag").intoSureBag;

beforeEach(async () => {
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (name: string) => stored.get(name) ?? null,
    setItem: (name: string, text: string) => stored.set(name, text),
  });
  vi.stubGlobal("window", { dispatchEvent: () => {} });
  vi.stubGlobal("fetch", (_: string, { body }: { body: string }) =>
    app(JSON.parse(body)),
  );
  app.mockReset().mockImplementation(noSignal);
  vi.resetModules();
  kept = await import("./kept-bags");
  ({ intoSureBag } = await import("./into-sure-bag"));
});
afterEach(() => vi.unstubAllGlobals());

const boots = {
  id: "boots",
  name: "Boots",
  person_id: null,
  bag_id: null,
  bag: null,
  pocket: null,
  packed: false,
} as PackingItem;
const bag = (id: string) =>
  ({
    id,
    name: id,
    kind: "suitcase",
    person_id: null,
    inside: null,
  }) as BagOnTrip;
const put = (from: string | null, bagId: string | null) =>
  kept.keepBags("ours", "trip", [{ id: "boots", from, bagId, pocket: null }]);
const waits = () => kept.keptBags.of("ours").boots.value;
const send = () => kept.keptBags.send("ours");

it("counts from every bag the app may still have it in", async () => {
  put(null, "red");
  put("red", "blue");
  expect(waits()).toMatchObject({ bagId: "blue", from: [null, "red"] });
  await send();
  put("blue", null);
  expect(waits()).toMatchObject({ bagId: null, from: [null, "red", "blue"] });

  app.mockImplementation(hears);
  expect(await send()).toBe(true);
  expect(app.mock.lastCall?.[0].kept).toHaveLength(1);
  // What the app has heard is done with.
  put(null, "red");
  expect(waits().from).toEqual([null]);
  await send();
});

it("shows a thing in its bag until the page has it there", () => {
  put(null, "red");
  const news = newsFor(kept.keptBags.of("ours"), new Date().toISOString());
  const shown = (...bags: string[]) =>
    kept.withBags([boots], news, bags.map(bag))[0].bag_id;
  expect(shown("red", "blue")).toBe("red");
  // It was deleted since.
  expect(shown("blue")).toBeNull();
});

it("puts a thing ticked elsewhere in the only bag, and takes it out", async () => {
  const pack = (...bags: string[]) =>
    intoSureBag("ours", "trip", { item: boots, bags: bags.map(bag) });
  expect(pack("red", "blue")).toBeNull();

  const takeOut = pack("red");
  expect(waits().bagId).toBe("red");
  // Packed once more since, the older taking out no longer counts.
  const takeOutAgain = pack("red");
  await takeOut?.();
  expect(waits().bagId).toBe("red");
  await takeOutAgain?.();
  expect(waits().bagId).toBeNull();
});
