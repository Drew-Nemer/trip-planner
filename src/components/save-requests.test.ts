import { afterEach, beforeEach, expect, test, vi } from "vitest";

const line = { isThere: true, takes: 0 };
let lastAnswered = true;
vi.mock("./connection", () => ({
  isConnected: () => lastAnswered,
  checkConnection: async () => {
    if (line.takes) await new Promise((done) => setTimeout(done, line.takes));
    lastAnswered = line.isThere;
    return line.isThere;
  },
}));

const { letGoOfSaves, NoAnswer, NoSignal, watchLine, watchSaves } =
  await import("./save-requests");

/** What reached the browser's own `fetch`, which never gets an answer. */
let sent: RequestInit[] = [];
const silent = (_: unknown, init: RequestInit = {}) => {
  sent.push(init);
  return new Promise<Response>((_, reject) =>
    // As Safari 16 does, without the reason.
    init.signal?.addEventListener("abort", () =>
      reject(new DOMException("Aborted", "AbortError")),
    ),
  );
};
const save = (body: BodyInit = "[]") =>
  window.fetch("/s/ours/t/trip", {
    method: "POST",
    headers: { "next-action": "4f" },
    body,
  });
/** How it ended so far, for something that may never end. */
const ending = (request: Promise<unknown>) => {
  const now = { is: "waiting" as unknown };
  request.then(
    () => (now.is = "answered"),
    (why) => (now.is = why),
  );
  return now;
};

beforeEach(() => {
  vi.useFakeTimers();
  line.isThere = true;
  line.takes = 0;
  lastAnswered = true;
  sent = [];
  vi.stubGlobal("window", { fetch: silent });
  watchSaves();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("a save nobody waits for any more is let go of, or the next one never leaves", async () => {
  const bag = ending(save());
  await vi.advanceTimersByTimeAsync(31_000);
  expect(bag.is).toBe("waiting");
  letGoOfSaves();
  await vi.advanceTimersByTimeAsync(0);
  expect(bag.is).toBeInstanceOf(NoAnswer);
});

test("one that stood in line behind it isn't sent while there is no signal", async () => {
  lastAnswered = false;
  line.isThere = false;
  await expect(save()).rejects.toBeInstanceOf(NoSignal);
  expect(sent).toHaveLength(0);
  line.isThere = true;
  ending(save());
  await vi.advanceTimersByTimeAsync(0);
  expect(sent).toHaveLength(1);
});

test("an answer that never comes on a line that works ends it as well", async () => {
  const bag = ending(save());
  await vi.advanceTimersByTimeAsync(89_000);
  expect(bag.is).toBe("waiting");
  await vi.advanceTimersByTimeAsync(2_000);
  expect(bag.is).toBeInstanceOf(NoAnswer);
});

test("a photo may fill a slow line for minutes", async () => {
  const form = new FormData();
  form.set("photo", new Blob(["…"]), "lake.jpg");
  const photo = ending(save(form));
  letGoOfSaves();
  await vi.advanceTimersByTimeAsync(4 * 60_000);
  expect(photo.is).toBe("waiting");
  await vi.advanceTimersByTimeAsync(2 * 60_000);
  expect(photo.is).toBeInstanceOf(NoAnswer);
});

test("whatever else the app asks for goes out as it is", async () => {
  lastAnswered = false;
  line.isThere = false;
  void window.fetch("/sw.js", { method: "HEAD" });
  letGoOfSaves();
  expect(sent).toEqual([{ method: "HEAD" }]);
});

test("three checks without an answer are enough, also on a slow line", async () => {
  line.isThere = false;
  const isSilent = vi.fn();
  watchLine(isSilent);
  await vi.advanceTimersByTimeAsync(17_900);
  expect(isSilent).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(200);
  expect(isSilent).toHaveBeenCalledOnce();

  // Each check waits twelve seconds: 6 and 3 times 12, without pauses.
  line.takes = 12_000;
  const isSilentToo = vi.fn();
  watchLine(isSilentToo);
  await vi.advanceTimersByTimeAsync(41_900);
  expect(isSilentToo).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(200);
  expect(isSilentToo).toHaveBeenCalledOnce();
});

test("an answer in between starts it anew, and nobody hears of it afterwards", async () => {
  const isSilent = vi.fn();
  const stop = watchLine(isSilent);
  line.isThere = false;
  await vi.advanceTimersByTimeAsync(12_100);
  line.isThere = true;
  await vi.advanceTimersByTimeAsync(6_000);
  line.isThere = false;
  await vi.advanceTimersByTimeAsync(12_000);
  stop();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(isSilent).not.toHaveBeenCalled();
});
