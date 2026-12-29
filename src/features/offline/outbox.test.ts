import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { BoxMessage } from "./box";
import type { Outbox } from "./outbox";

const answers = vi.fn<(message: BoxMessage<string>) => Promise<Response>>();
const heard: string[] = [];
let box: Outbox<string>;

/** Names are its own keys, as in a browser. */
class Store {
  [name: string]: unknown;
  getItem(name: string) {
    return (this[name] as string | undefined) ?? null;
  }
  setItem(name: string, text: string) {
    this[name] = text;
  }
}

/** The app opened afresh: nothing is remembered but what was stored. */
async function openApp() {
  vi.resetModules();
  const { outbox } = await import("./outbox");
  box = outbox({
    name: "test",
    path: "test",
    isValue: (value): value is string => typeof value === "string",
  });
}
const has = () => Response.json({ saved: new Date().toISOString() });
const waits = () => box.waiting().map(({ spaceKey }) => spaceKey);

beforeEach(async () => {
  heard.length = 0;
  answers.mockReset();
  vi.stubGlobal("localStorage", new Store());
  vi.stubGlobal("window", {
    dispatchEvent: (event: Event) => heard.push(event.type),
  });
  vi.stubGlobal("fetch", (_: string, { body }: { body: string }) =>
    answers(JSON.parse(body)),
  );
  await openApp();
});
afterEach(() => vi.unstubAllGlobals());

it("keeps what was done without signal through a closed app", async () => {
  answers.mockRejectedValue(new TypeError("Failed to fetch"));
  box.put("ours", { bed: "dark" });
  expect(await box.send("ours")).toBe(false);
  await openApp();
  expect(waits()).toEqual(["ours"]);
  expect(box.of("theirs")).toEqual({});

  answers.mockImplementation(async () => has());
  expect(await box.send("ours")).toBe(true);
  expect(waits()).toEqual([]);
  expect(box.of("ours").bed.value).toBe("dark");
  expect(heard).toHaveLength(1);
});

it("waits when something else answers, such as a hotel's sign-in page", async () => {
  answers.mockImplementation(async () => new Response("<html>Welcome"));
  box.put("ours", { bed: "dark" });
  expect(await box.send("ours")).toBe(false);
  answers.mockImplementation(async () => Response.json({ hello: "guest" }));
  expect(await box.send("ours")).toBe(false);
  expect(waits()).toEqual(["ours"]);
});

it("lets go of what the app will never take", async () => {
  answers.mockImplementation(async () =>
    Response.json({ refused: true }, { status: 400 }),
  );
  box.put("ours", { bed: "dark" });
  expect(await box.send("ours")).toBe(true);
  expect(box.of("ours")).toEqual({});
});

it("counts the second of two after the first, though its answer was lost", async () => {
  const sent: BoxMessage<string>[] = [];
  answers.mockImplementation(async (message) => {
    sent.push(message);
    if (sent.length > 1) return has();
    // Done again while the first message is on its slow way.
    box.put("ours", { bed: "lit" });
    await new Promise((over) => setTimeout(over, 40));
    throw new TypeError("Failed to fetch");
  });
  box.put("ours", { bed: "dark" });
  await box.send("ours");
  expect(await box.send("ours")).toBe(true);
  const [first, second] = sent.map(({ kept }) => kept[0]);
  expect(second.value).toBe("lit");
  expect(second.at - first.at).toBeGreaterThanOrEqual(40);
});
