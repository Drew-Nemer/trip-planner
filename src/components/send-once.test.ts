import { afterEach, beforeEach, expect, it, vi } from "vitest";

const stored = new Map<string, string>();
let sendOnce: typeof import("./send-once").sendOnce;

const signal = { isThere: true };
vi.mock("./connection", () => ({
  isConnected: () => signal.isThere,
  checkConnection: async () => signal.isThere,
}));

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
  signal.isThere = true;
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

it("knows the id when the phone forgot what it had stored", async () => {
  const first = await lose([COCOA]);
  // An iPhone that stops the app's network before it wrote this down.
  stored.clear();
  // In another household the same words are something else.
  vi.stubGlobal("location", { pathname: "/s/theirs/t/trip" });
  expect(await send([COCOA])).not.toEqual(first);
  vi.stubGlobal("location", { pathname: "/s/ours/t/trip" });
  expect(await send([COCOA])).toEqual(first);
  expect(await send([COCOA])).not.toEqual(first);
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

it("keeps the id when the answer comes after it was given up on", async () => {
  // Three looks at the signal without an answer, and it says "may not be saved".
  vi.stubGlobal("navigator", { onLine: true });
  const { withSignal, whyNotSaved } = await import("./save-failed");
  let answer = () => {};
  let arrived: string[] = [];
  const slow = (ids: string[]) => {
    arrived = ids;
    return new Promise<void>((done) => {
      answer = done;
    });
  };
  const said = withSignal(() => sendOnce("trip", [COCOA], slow)).catch(
    whyNotSaved,
  );
  signal.isThere = false;
  await vi.advanceTimersByTimeAsync(60_000);
  expect(await said).toMatch(/may not be saved/);
  answer();
  await vi.advanceTimersByTimeAsync(0);
  expect(await send([COCOA])).toEqual(arrived);
});

it("counts moving to another page as an answer", async () => {
  const { redirect } = await import("next/navigation");
  let first: string[] = [];
  const save = async (ids: string[]) => {
    first = ids;
    redirect("/s/ours/t/new");
  };
  await expect(sendOnce("trip", [COCOA], save)).rejects.toThrow();
  expect(await send([COCOA])).not.toEqual(first);
});

const form = (fields: Record<string, string>) => {
  const made = new FormData();
  for (const [name, value] of Object.entries(fields)) made.set(name, value);
  return made;
};
const asSent = async (sent: FormData) => String(sent.get("_as"));
const noAnswer = async (sent: FormData) => {
  let as = "";
  const { sendForm } = await import("./send-form");
  const lost = sendForm(async (arrived) => {
    as = await asSent(arrived);
    throw new TypeError("Load failed");
  }, sent);
  await expect(lost).rejects.toThrow("Load failed");
  return as;
};

it("sends the same form again under the id it had", async () => {
  const { sendForm } = await import("./send-form");
  const ann = { name: "Ann", _changed: "name" };
  const first = await noAnswer(form(ann));
  expect(first).toMatch(/^[0-9a-f-]{36}$/);
  // Which fields were touched says nothing about what is added.
  expect(await noAnswer(form({ ...ann, _changed: "" }))).toBe(first);
  expect(await noAnswer(form({ ...ann, name: "Anna" }))).not.toBe(first);
  // Another trip's page: the same words are something else there.
  vi.stubGlobal("location", { pathname: "/s/ours/t/other" });
  expect(await sendForm(asSent, form(ann))).not.toBe(first);
  vi.stubGlobal("location", { pathname: "/s/ours/t/trip" });
  expect(await sendForm(asSent, form(ann))).toBe(first);
  expect(await sendForm(asSent, form(ann))).not.toBe(first);
});
