import { afterEach, beforeEach, expect, it, vi } from "vitest";

/** Names are its own keys, as in a browser. */
class Store {
  [name: string]: unknown;
  getItem(name: string) {
    return (this[name] as string | undefined) ?? null;
  }
  setItem(name: string, text: string) {
    this[name] = text;
  }
  removeItem(name: string) {
    delete this[name];
  }
  clear() {
    for (const name of Object.keys(this)) delete this[name];
  }
}

const deleted: string[] = [];
const tick = (at: number, isSent: boolean) => ({
  itemId: "1c80ec21-2cce-4c54-b27e-eeb0cf81585a",
  leg: "out",
  packed: true,
  at,
  ...(isSent && { sent: at }),
});

beforeEach(() => {
  vi.resetModules();
  deleted.length = 0;
  vi.stubGlobal("localStorage", new Store());
  vi.stubGlobal("sessionStorage", new Store());
  vi.stubGlobal("navigator", {});
  const caches = {
    keys: async () => ["pages-v1", "photos-v1", "assets-v1", "reminders-v1"],
    delete: async (name: string) => deleted.push(name),
  };
  vi.stubGlobal("caches", caches);
  vi.stubGlobal("window", { caches, localStorage, sessionStorage });
});
afterEach(() => vi.unstubAllGlobals());

const left = () => Object.keys(localStorage).sort();

it("clears what is kept of the trips, and leaves the phone's own switches", async () => {
  for (const name of [
    "last-space",
    "page-left",
    "seen-trip-1",
    "typed-ours-todo",
    "typed-theirs-note",
    "something-new",
    "guide-seen",
    "reminders:ours",
  ]) {
    localStorage.setItem(name, "ours");
  }
  sessionStorage.setItem("last-save", "1");
  const { forgetTrips } = await import("./forget");
  await forgetTrips(["ours"]);
  expect(left()).toEqual([
    "guide-seen",
    "known-spaces",
    "last-space",
    "reminders:ours",
  ]);
  expect(localStorage.getItem("known-spaces")).toBe("[]");
  expect(localStorage.getItem("last-space")).toBe("");
  expect(Object.keys(sessionStorage)).toEqual([]);
  expect(deleted).toEqual(["pages-v1", "photos-v1"]);
});

it("leaves the way back into trips that the account doesn't know", async () => {
  const friends = { key: "friends", name: "Ski week", invited: true };
  const known = [{ key: "ours", name: "Ours", invited: false }, friends];
  localStorage.setItem("known-spaces", JSON.stringify(known));
  localStorage.setItem("last-space", "ours");
  const { forgetTrips } = await import("./forget");
  await forgetTrips(["ours"]);
  const kept = localStorage.getItem("known-spaces") ?? "";
  expect(JSON.parse(kept)).toEqual([friends]);
  expect(localStorage.getItem("last-space")).toBe("friends");
});

it("leaves ticks that the app never got, and only those", async () => {
  const now = Date.now();
  localStorage.setItem("ticks-ours", JSON.stringify({ a: tick(now, true) }));
  localStorage.setItem("ticks-theirs", JSON.stringify({ a: tick(now, false) }));
  const { forgetTrips } = await import("./forget");
  await forgetTrips(["ours", "theirs"]);
  expect(left().filter((name) => name.startsWith("ticks-"))).toEqual([
    "ticks-theirs",
  ]);
});

it("leaves taps at checkout that the app never got, and only those", async () => {
  const value = {
    tripId: "trip",
    day: "2027-01-02",
    kind: "home",
    place: "bed",
    looked: true,
  };
  const at = Date.now();
  const saved = new Date(at).toISOString();
  localStorage.setItem(
    "leaving-ours",
    JSON.stringify({ a: { value, at, saved } }),
  );
  localStorage.setItem("leaving-theirs", JSON.stringify({ a: { value, at } }));
  const { forgetTrips } = await import("./forget");
  await forgetTrips(["ours", "theirs"]);
  expect(left().filter((name) => name.startsWith("leaving-"))).toEqual([
    "leaving-theirs",
  ]);
});
