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
  const open = () => {
    const heard = new Map<string, (event: unknown) => void>();
    const listen = (name: string, then: (event: unknown) => void) =>
      heard.set(name, then);
    const document = { readyState: "loading" };
    openWhole({
      addEventListener: listen,
      setTimeout: (then: () => void, ms: number) => setTimeout(then, ms),
      sessionStorage: {
        getItem: (name: string) => stored.get(name) ?? null,
        setItem: (name: string, value: string) => stored.set(name, value),
      },
      location: { reload },
      document,
      navigator: { serviceWorker: { controller: { postMessage: told } } },
      navigation: { addEventListener: listen },
    } as unknown as Parameters<typeof openWhole>[0]);
    const fails = (matches = true) =>
      heard.get("error")?.({
        target: { matches: (what: string) => matches && what === SCRIPT },
      });
    return { document, fails, hears: (name: string) => heard.get(name) };
  };
  return { open, reload, told };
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

test("the second time it asks for the copy, and then it stops", () => {
  const { open, reload, told } = tab();
  for (let time = 0; time < 4; time += 1) {
    open().fails();
    vi.advanceTimersByTime(2000);
  }
  expect(told).toHaveBeenCalledExactlyOnceWith({ type: "slow" });
  expect(reload).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(60_000);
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
