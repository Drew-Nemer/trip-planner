import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TickMessage } from "./ticks";

const stored = new Map<string, string>();
let store: typeof import("./tick-store");
let ticks: typeof import("./ticks");
const answers = vi.fn<(message: TickMessage) => Promise<Response>>();
const heard: string[] = [];

/** The app opened afresh: nothing is remembered but what was stored. */
async function openApp() {
  vi.resetModules();
  store = await import("./tick-store");
  ticks = await import("./ticks");
}
const waiting = (spaceKey = "ours") => ticks.waitingIn(store.ticksOf(spaceKey));
const has = (ahead = 0) => Response.json({ ahead });

beforeEach(async () => {
  stored.clear();
  heard.length = 0;
  answers.mockReset();
  vi.stubGlobal("localStorage", {
    getItem: (name: string) => stored.get(name) ?? null,
    setItem: (name: string, text: string) => void stored.set(name, text),
  });
  vi.stubGlobal("window", {
    dispatchEvent: (event: Event) => heard.push(event.type),
  });
  vi.stubGlobal("fetch", (_: string, { body }: { body: string }) =>
    answers(JSON.parse(body)),
  );
  await openApp();
});
afterEach(() => vi.unstubAllGlobals());

describe("sending the ticks a phone kept", () => {
  it("keeps a tick made without signal through a closed app", async () => {
    answers.mockRejectedValue(new TypeError("Failed to fetch"));
    store.tick("ours", ["coat"], true, "out");
    expect(await store.sendTicks("ours")).toBe(false);
    await openApp();
    expect(waiting()).toMatchObject([{ itemId: "coat", packed: true }]);

    answers.mockImplementation(async () => has());
    expect(await store.sendTicks("ours")).toBe(true);
    expect(waiting()).toHaveLength(0);
    expect(heard).toEqual([store.TICKS_SENT]);
  });

  it("never mixes up two households on one phone", async () => {
    answers.mockRejectedValue(new TypeError("Failed to fetch"));
    store.tick("ours", ["coat"], true, "out");
    await store.sendTicks("ours");
    expect(store.ticksOf("theirs")).toEqual({});
    expect(await store.sendTicks("theirs")).toBe(true);
    expect(answers).toHaveBeenCalledOnce();
  });

  it("sends ticks made in one go together, and later ones after them", async () => {
    let answer = () => {};
    answers.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = () => resolve(has());
        }),
    );
    answers.mockImplementation(async () => has());
    store.tick("ours", ["coat"], true, "out");
    store.tick("ours", ["hat"], true, "out");
    await vi.waitFor(() => expect(answers).toHaveBeenCalled());
    store.tick("ours", ["coat"], false, "out");
    const done = store.sendTicks("ours");
    answer();
    expect(await done).toBe(true);
    const sent = answers.mock.calls.map(([{ ticks }]) =>
      ticks.map(({ itemId, packed }) => `${itemId} ${packed}`),
    );
    expect(sent).toEqual([["coat true", "hat true"], ["coat false"]]);
    expect(waiting()).toHaveLength(0);
  });

  // The line took three seconds for the first message and none for the next, so
  // the app's clock seemed to be three seconds ahead, and then not at all.
  it.each([
    ["answered late", () => has(3000)],
    ["never answered", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("lets an untick win over its tick, %s", async (_, end) => {
    const now = vi.spyOn(Date, "now").mockReturnValue(10_000);
    let answer = () => {};
    answers.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = () => resolve(end());
        }),
    );
    answers.mockImplementation(async () => has());
    store.tick("ours", ["coat"], true, "out");
    await vi.waitFor(() => expect(answers).toHaveBeenCalled());
    now.mockReturnValue(11_000);
    store.tick("ours", ["coat"], false, "out");
    const done = store.sendTicks("ours");
    now.mockReturnValue(13_000);
    answer();
    await done;
    expect(await store.sendTicks("ours")).toBe(true);
    now.mockRestore();

    const [first, second] = answers.mock.calls.map(([{ ticks }]) => ticks[0]);
    expect(second.packed).toBe(false);
    expect(ticks.madeAt(second.at, 0) > ticks.madeAt(first.at, 3000)).toBe(
      true,
    );
  });

  it("waits when what answers is not the app, or the app has a fault", async () => {
    answers.mockResolvedValueOnce(new Response("<h1>Hotel Wi-Fi</h1>"));
    store.tick("ours", ["coat"], true, "out");
    expect(await store.sendTicks("ours")).toBe(false);
    answers.mockResolvedValueOnce(new Response("", { status: 500 }));
    expect(await store.sendTicks("ours")).toBe(false);
    answers.mockResolvedValueOnce(Response.json({ error: 1 }, { status: 404 }));
    expect(await store.sendTicks("ours")).toBe(false);
    expect(waiting()).toHaveLength(1);
  });

  it("lets go of ticks the app will never take", async () => {
    answers.mockResolvedValue(
      Response.json({ refused: true }, { status: 400 }),
    );
    store.tick("ours", ["coat"], true, "out");
    expect(await store.sendTicks("ours")).toBe(true);
    expect(store.ticksOf("ours")).toEqual({});
  });

  it("still shows and sends ticks when the browser stores nothing", async () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    });
    answers.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    store.tick("ours", ["coat"], true, "out");
    await store.sendTicks("ours");
    expect(waiting()).toHaveLength(1);
    answers.mockResolvedValue(has());
    expect(await store.sendTicks("ours")).toBe(true);
  });
});
