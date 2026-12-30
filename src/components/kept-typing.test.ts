import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const stored = new Map<string, string>();
let typing: typeof import("./kept-typing");
const DAY = 24 * 60 * 60 * 1000;

/** The page loaded afresh, in this household. */
async function load(spaceKey = "ours") {
  vi.resetModules();
  vi.stubGlobal("location", { pathname: `/s/${spaceKey}/t/trip` });
  typing = await import("./kept-typing");
}

beforeEach(async () => {
  stored.clear();
  vi.useFakeTimers();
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

describe("what is typed and not saved", () => {
  it("is there after the page is loaded afresh", async () => {
    typing.keepTyped("add-trip", "Dinner at 7");
    await load();
    expect(typing.readTyped("add-trip")?.text).toBe("Dinner at 7");
  });

  it("is under a name that signing out clears", () => {
    typing.keepTyped("add-trip", "Dinner at 7");
    expect([...stored.keys()]).toEqual(["typed-ours-add-trip"]);
  });

  it("is not there in another household", async () => {
    typing.keepTyped("add-trip", "Dinner at 7");
    await load("theirs");
    expect(typing.readTyped("add-trip")).toBeNull();
  });

  it("is nothing to keep once it says what is saved", () => {
    typing.keepTyped("note", "Window table", { was: "Window" });
    typing.keepTyped("note", "Window ", { was: "Window" });
    expect(stored.size).toBe(0);
  });

  it("is forgotten after three days, and cleared away", async () => {
    typing.keepTyped("old", "Skis");
    vi.advanceTimersByTime(3 * DAY + 1);
    expect(typing.readTyped("old")).toBeNull();
    await load();
    typing.keepTyped("new", "Boots");
    expect([...stored.keys()]).toEqual(["typed-ours-new"]);
  });

  it("is let go when it can't be read", () => {
    stored.set("typed-ours-note", "{");
    expect(typing.readTyped("note")).toBeNull();
  });

  it("does no harm where nothing can be stored", () => {
    vi.stubGlobal("localStorage", undefined);
    typing.keepTyped("note", "Window table");
    expect(typing.readTyped("note")).toBeNull();
  });
});

describe("offering it after a page load", () => {
  const offered = () => {
    const parts: string[] = [];
    typing.offerTyped("plan-", (part) => parts.push(part) > 0);
    return parts;
  };

  it("names the last one typed, and only once", () => {
    typing.keepTyped("plan-a note", "Ask");
    vi.advanceTimersByTime(1000);
    typing.keepTyped("plan-b note", "Tell");
    typing.keepTyped("add-trip", "Dinner");
    expect(offered()).toEqual(["plan-b note"]);
    expect(offered()).toEqual(["plan-a note"]);
    expect(offered()).toEqual([]);
    expect(typing.readTyped("plan-b note")?.text).toBe("Tell");
  });

  it("leaves out what was put away by hand", () => {
    typing.keepTyped("plan-a note", "Ask", { told: true });
    expect(offered()).toEqual([]);
  });

  it("goes on to the next when one can't be offered here", () => {
    typing.keepTyped("plan-a note", "Ask");
    vi.advanceTimersByTime(1000);
    typing.keepTyped("plan-gone note", "Tell");
    const found: string[] = [];
    typing.offerTyped("plan-", (part, kept) => {
      if (part.startsWith("plan-gone")) return false;
      found.push(kept.text);
      return true;
    });
    expect(found).toEqual(["Ask"]);
  });
});

describe("what is sent and not known to be saved", () => {
  const back: string[] = [];
  /** Takes one up in a line that has room for it, or has not. */
  const take = (part = "todo", hasRoom = true) =>
    typing.takeSent(part, (text) => (hasRoom ? back.push(text) : null));
  beforeEach(() => void back.splice(0));

  it("comes back once when the app was closed before the answer", async () => {
    typing.holdSent("todo", "Buy sunscreen");
    await load();
    take();
    take();
    expect(back).toEqual(["Buy sunscreen"]);
    expect(stored.size).toBe(0);
  });

  it("is let go once it is saved", async () => {
    typing.holdSent("todo", "Buy sunscreen").drop();
    await load();
    expect(take()).toBeNull();
    expect(stored.size).toBe(0);
  });

  it("is not offered while this page still waits for the answer", () => {
    const held = typing.holdSent("todo", "Buy sunscreen");
    expect(take()).toBeNull();
    held.leave();
    expect(take()).not.toBeNull();
  });

  it("comes back one by one, in the order it was sent", async () => {
    typing.holdSent("todo", "Socks");
    typing.holdSent("todo", "Hat");
    await load();
    take();
    take();
    expect(back).toEqual(["Socks", "Hat"]);
  });

  it("stays held while there is no room for it", async () => {
    typing.holdSent("todo", "Buy sunscreen");
    await load();
    expect(take("todo", false)).toBeNull();
    expect(take()).not.toBeNull();
  });

  it("only comes back in its own line, in its own household", async () => {
    typing.holdSent("line Type a to-do", "Buy sunscreen");
    await load("theirs");
    expect(take("line Type a to-do")).toBeNull();
    await load();
    expect(take("line Type a")).toBeNull();
    expect(take("line Type a to-do")).not.toBeNull();
  });

  it("does not stand in for what is being typed", () => {
    typing.keepTyped("add-trip", "Dinner");
    typing.holdSent("add-trip", "Sleigh ride");
    expect(typing.readTyped("add-trip")?.text).toBe("Dinner");
    const parts: string[] = [];
    typing.offerTyped("add-", (part) => parts.push(part) > 0);
    expect(parts).toEqual(["add-trip"]);
  });

  it("is under a name that signing out clears", () => {
    typing.holdSent("todo", "Buy sunscreen");
    expect([...stored.keys()][0]).toMatch(/^typed-/);
  });

  it("holds nothing for what is added without a word", () => {
    typing.holdSent("add-trip", "").leave();
    expect(stored.size).toBe(0);
  });
});
