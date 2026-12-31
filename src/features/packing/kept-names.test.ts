import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { type BoxMessage, newsFor } from "@/features/offline/box";
import type { PackingItem } from "@/lib/database.types";
import type { NewName } from "./kept-names";
import { withNames } from "./rename";

vi.mock("server-only", () => ({}));

const app = vi.fn<(message: BoxMessage<NewName>) => Promise<Response>>();
const hears = async () => Response.json({ saved: new Date().toISOString() });
let kept: typeof import("./kept-names");
let outboxes: typeof import("@/features/offline/outboxes");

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
  app.mockReset().mockRejectedValue(new TypeError("Failed to fetch"));
  vi.resetModules();
  kept = await import("./kept-names");
  outboxes = await import("@/features/offline/outboxes");
});
afterEach(() => vi.unstubAllGlobals());

const COAT = {
  id: "coat",
  name: "White faux fur coat",
  category: "clothing",
  slot: null,
  look: null,
  details: {},
} as Partial<PackingItem> as PackingItem;
const shown = (item = COAT) =>
  withNames(
    [item],
    newsFor(kept.keptNames.of("ours"), new Date().toISOString()),
  )[0];
const call = (name: string) => kept.keepName("ours", shown(), name);
const send = () => kept.keptNames.send("ours");

it("shows a name typed without signal, and the thing stays what it is", () => {
  call(" The fluffy one ");
  expect(shown()).toMatchObject({
    name: "The fluffy one",
    category: "clothing",
    look: { is: "White faux fur coat" },
  });
});

it("sends the newest name once there is signal", async () => {
  call("The fluffy one");
  expect(await send()).toBe(false);
  call("Fluffy");
  app.mockImplementation(hears);
  expect(await send()).toBe(true);
  expect(app.mock.lastCall?.[0].kept).toMatchObject([
    {
      value: {
        itemId: "coat",
        name: "Fluffy",
        from: ["White faux fur coat", "The fluffy one"],
      },
    },
  ]);
});

it("leaves a thing its name when nothing was typed, or the same", () => {
  call("  ");
  call("White faux fur coat");
  expect(kept.keptNames.of("ours")).toEqual({});
});

it("gives way to what someone else called it since", () => {
  call("The fluffy one");
  const theirs = { ...COAT, name: "Ski coat" };
  expect(shown(theirs)).toBe(theirs);
});

it("counts a thing once when its bag waits too", async () => {
  call("The fluffy one");
  const { keepBags } = await import("./kept-bags");
  const move = { id: "coat", from: null, bagId: "red", pocket: null };
  keepBags("ours", "trip", [move]);
  expect(outboxes.countWaiting("ours", new Set())).toBe(1);
  expect(outboxes.countWaiting("ours", new Set(["coat"]))).toBe(0);
});
