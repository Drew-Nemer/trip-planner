import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetTap, settleTaps, watchTaps } from "./double-tap";

describe("a double tap", () => {
  const location = { pathname: "/board" };
  let page: EventTarget & { location?: typeof location };
  let now = 0;
  beforeEach(() => {
    now += 10_000;
    location.pathname = "/board";
    vi.spyOn(performance, "now").mockImplementation(() => now);
    page = Object.assign(new EventTarget(), { location });
    vi.stubGlobal("window", page);
    vi.stubGlobal("document", new EventTarget());
    watchTaps();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** Taps, and says whether the tap got through to the page. */
  const tap = (clientX: number, clientY: number, detail = 1) => {
    const event = new Event("click", { cancelable: true });
    page.dispatchEvent(
      Object.assign(event, { clientX, clientY, detail }) as Event,
    );
    return !event.defaultPrevented;
  };

  it("doesn't press what has just opened under the finger", () => {
    expect(tap(100, 300)).toBe(true);
    settleTaps();
    now += 250;
    expect(tap(104, 296)).toBe(false);
  });

  it("still counts as one when it is three or four", () => {
    tap(100, 300);
    settleTaps();
    for (let i = 0; i < 3; i += 1) {
      now += 300;
      expect(tap(100, 300)).toBe(false);
    }
    now += 700;
    expect(tap(100, 300)).toBe(true);
  });

  it("lets a tap anywhere else through at once", () => {
    tap(100, 300);
    settleTaps();
    now += 100;
    expect(tap(100, 380)).toBe(true);
  });

  it("is over once a pull has closed the panel, and counts once after it", () => {
    tap(100, 300);
    now += 5000;
    forgetTap();
    settleTaps();
    now += 100;
    expect(tap(100, 300)).toBe(true);
    settleTaps();
    now += 100;
    expect(tap(100, 300)).toBe(false);
  });

  it("doesn't press anything on the page it led to", () => {
    tap(100, 300);
    now += 700;
    location.pathname = "/outfits";
    expect(tap(100, 300)).toBe(false);
  });

  it("lets quick taps on one button through where nothing opens", () => {
    tap(300, 40);
    for (let i = 0; i < 3; i += 1) {
      now += 150;
      expect(tap(300, 40)).toBe(true);
    }
  });

  it("leaves the keyboard alone", () => {
    tap(0, 0);
    settleTaps();
    expect(tap(0, 0, 0)).toBe(true);
  });
});
