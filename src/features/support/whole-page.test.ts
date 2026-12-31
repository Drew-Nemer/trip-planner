import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { openWhole } from "./whole-page";

const SCRIPT = "script[async][src], link[rel=stylesheet]";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

/** A tab. `open` is a page in it, after each reload a new one. */
function tab() {
  const stored = new Map<string, string>();
  const reload = vi.fn();
  const told = vi.fn();
  const sending = { now: false };
  const open = (wasBroken = false) => {
    const heard = new Map<string, (event: unknown) => void>();
    const listen = (name: string, then: (event: unknown) => void) =>
      heard.set(name, then);
    let isBroken = wasBroken;
    let answers: (number | undefined)[] = [];
    const document = {
      readyState: "loading",
      querySelector: () => (isBroken ? {} : null),
      querySelectorAll: () => answers.map((_, at) => ({ src: String(at) })),
    };
    const unread: unknown[] = ["for the app"];
    let changed = () => {};
    openWhole({
      addEventListener: listen,
      dispatchEvent: () => !sending.now,
      setTimeout: (then: () => void, ms: number) => setTimeout(then, ms),
      sessionStorage: {
        getItem: (name: string) => stored.get(name) ?? null,
        setItem: (name: string, value: string) => stored.set(name, value),
      },
      location: { reload },
      document,
      __next_f: unread,
      performance: {
        getEntriesByName: (at: string) =>
          at in answers ? [{ responseStatus: answers[Number(at)] }] : [],
      },
      navigator: { serviceWorker: { controller: { postMessage: told } } },
      navigation: { addEventListener: listen },
      MutationObserver: class {
        constructor(then: () => void) {
          changed = then;
        }
        observe() {}
        disconnect() {}
      },
    } as unknown as Parameters<typeof openWhole>[0]);
    const fails = (matches = true) =>
      heard.get("error")?.({
        target: { matches: (what: string) => matches && what === SCRIPT },
      });
    const breaks = (is = true) => {
      isBroken = is;
      changed();
    };
    const hears = (name: string) => heard.get(name);
    /** Everything has come or failed. Says what each file was answered with. */
    const loads = (said: typeof answers, hasStarted = true) => {
      answers = said;
      if (hasStarted) unread.length = 0;
      heard.get("load")?.({});
    };
    return { document, fails, breaks, hears, loads };
  };
  return { open, reload, told, sending };
}

test("a page that misses a script opens again, once for all of them", () => {
  const { open, reload, told } = tab();
  const page = open();
  page.fails();
  page.fails();
  vi.advanceTimersByTime(5000);
  expect(reload).toHaveBeenCalledTimes(1);
  expect(told).not.toHaveBeenCalled();
});

test.each([
  ["cut off", [200, 0, 200], true, 1],
  ["not found", [200, 404, 200], true, 1],
  ["the app never started, and the browser tells nothing", [], false, 1],
  ["all of it came", [200, 200, 200], true, 0],
  ["a browser that doesn't tell", [undefined, undefined], true, 0],
  ["a browser that calls everything nothing", [0, 0, 0], true, 0],
])("a file that failed before anybody listened: %s", (_, answers, hasStarted, times) => {
  const { open, reload } = tab();
  open().loads(answers, hasStarted);
  vi.advanceTimersByTime(5000);
  expect(reload).toHaveBeenCalledTimes(times);
});

test("the second time it asks for the copy, and then it stops", () => {
  const { open, reload, told } = tab();
  for (let time = 0; time < 4; time += 1) {
    open().fails();
    vi.advanceTimersByTime(2000);
  }
  expect(told).toHaveBeenCalledExactlyOnceWith({ type: "slow" });
  expect(reload).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(600_000);
  open().fails();
  vi.advanceTimersByTime(2000);
  expect(reload).toHaveBeenCalledTimes(3);
});

test("what fails later, or isn't part of the page, changes nothing", () => {
  const { open, reload } = tab();
  const page = open();
  page.fails(false);
  page.hears("error")?.({ target: {} });
  page.document.readyState = "complete";
  page.fails();
  vi.advanceTimersByTime(5000);
  expect(reload).not.toHaveBeenCalled();
});

test("a page somebody is leaving stays out of the way", () => {
  const { open, reload } = tab();
  const page = open();
  page.hears("navigate")?.({ destination: { sameDocument: false } });
  page.fails();
  vi.advanceTimersByTime(5000);
  expect(reload).not.toHaveBeenCalled();
});

test("a new address for the same page is no leaving", () => {
  const { open, reload } = tab();
  const page = open();
  page.hears("navigate")?.({ destination: { sameDocument: true } });
  page.fails();
  vi.advanceTimersByTime(5000);
  expect(reload).toHaveBeenCalledTimes(1);
});

test("a page that broke opens again, the second time the newest one", () => {
  const { open, reload, told } = tab();
  for (let time = 0; time < 4; time += 1) {
    const page = open();
    page.document.readyState = "complete";
    page.breaks();
    vi.advanceTimersByTime(2000);
  }
  expect(told).toHaveBeenCalledExactlyOnceWith({ type: "newest" });
  expect(reload).toHaveBeenCalledTimes(2);
});

test("a page that comes round by itself is left alone", () => {
  const { open, reload } = tab();
  const page = open();
  page.breaks(false);
  page.breaks();
  page.breaks(false);
  vi.advanceTimersByTime(9000);
  expect(reload).not.toHaveBeenCalled();
});

test("a page that breaks while it is left waits for the next one", () => {
  const { open, reload } = tab();
  const page = open();
  page.hears("navigate")?.({ destination: { sameDocument: false } });
  page.fails();
  page.breaks();
  vi.advanceTimersByTime(7000);
  expect(reload).not.toHaveBeenCalled();
  vi.advanceTimersByTime(2000);
  expect(reload).toHaveBeenCalledTimes(1);
});

test("nothing opens again while something is still being sent", () => {
  const { open, reload, sending } = tab();
  sending.now = true;
  open().breaks();
  vi.advanceTimersByTime(30_000);
  expect(reload).not.toHaveBeenCalled();
  sending.now = false;
  vi.advanceTimersByTime(1000);
  expect(reload).toHaveBeenCalledTimes(1);
});

test("a page that broke before anybody looked opens again too", () => {
  const { open, reload } = tab();
  open(true);
  vi.advanceTimersByTime(2000);
  expect(reload).toHaveBeenCalledTimes(1);
});
