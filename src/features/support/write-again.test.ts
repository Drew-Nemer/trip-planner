import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { writeAgain } from "./write-again";

const NOT_YET =
  "Attempt to use History API from a document that isn't fully active";

let written: string[];
let refuses: string | null;

/** A window whose browser takes down addresses, or refuses to. */
function open() {
  const take = (way: string) => (_state: unknown, _: string, url?: unknown) => {
    if (refuses) throw new DOMException(refuses, "SecurityError");
    written.push(`${way} ${url}`);
  };
  const history = { pushState: take("push"), replaceState: take("replace") };
  writeAgain({ history, setTimeout } as unknown as Window);
  return history;
}

beforeEach(() => {
  vi.useFakeTimers();
  written = [];
  refuses = null;
});
afterEach(() => vi.useRealTimers());

test("an address is taken down at once", () => {
  open().replaceState({}, "", "/packing");
  expect(written).toEqual(["replace /packing"]);
});

test("a page that isn't there yet, for the browser, doesn't break", () => {
  const history = open();
  refuses = NOT_YET;
  history.replaceState({}, "", "/packing");
  vi.advanceTimersByTime(300);
  expect(written).toEqual([]);
  refuses = null;
  vi.advanceTimersByTime(100);
  expect(written).toEqual(["replace /packing"]);
  vi.advanceTimersByTime(10_000);
  expect(written).toHaveLength(1);
});

test("what comes meanwhile is taken down after it, in order", () => {
  const history = open();
  refuses = NOT_YET;
  history.replaceState({}, "", "/packing");
  refuses = null;
  history.pushState({}, "", "/packing?bag=1");
  expect(written).toEqual(["replace /packing", "push /packing?bag=1"]);
  vi.advanceTimersByTime(10_000);
  expect(written).toHaveLength(2);
});

test("it stops when the browser never takes it, and starts afresh", () => {
  const history = open();
  refuses = NOT_YET;
  history.replaceState({}, "", "/packing");
  vi.advanceTimersByTime(60_000);
  expect(vi.getTimerCount()).toBe(0);
  refuses = null;
  history.replaceState({}, "", "/board");
  expect(written).toEqual(["replace /board"]);
});

test("any other fault is still one", () => {
  const history = open();
  refuses = "Blocked attempt to use history.replaceState()";
  expect(() => history.replaceState({}, "", "https://elsewhere")).toThrow(
    "Blocked",
  );
  expect(vi.getTimerCount()).toBe(0);
});
