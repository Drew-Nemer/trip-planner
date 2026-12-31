import { UnrecognizedActionError } from "next/dist/client/components/unrecognized-action-error";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const signal = { isThere: true };
vi.mock("./connection", () => ({
  isConnected: () => signal.isThere,
  checkConnection: async () => signal.isThere,
}));

const { MAYBE_SAVED, saved, whyNotSaved, withSignal } = await import(
  "./save-failed"
);

/** What someone reads when this save fails. */
const said = (save: () => Promise<unknown>) =>
  withSignal(save).then(() => null, whyNotSaved);

beforeEach(() => {
  signal.isThere = true;
  vi.stubGlobal("navigator", {});
});
afterEach(() => vi.unstubAllGlobals());

test("without signal nothing is sent, and it says so", async () => {
  signal.isThere = false;
  const save = vi.fn();
  expect(await said(save)).toMatch(/isn’t saved/);
  expect(save).not.toHaveBeenCalled();
});

// The app may have it already. Saying "isn't saved" got the same list saved
// twice.
test("a save whose answer got lost may be saved", async () => {
  const lost = () => Promise.reject(new TypeError("Load failed"));
  expect(await said(lost)).toMatch(/may not be saved.*Look before/);
});

test("only then the page is read again, so there is something to look at", async () => {
  const page = new EventTarget();
  const read = vi.fn();
  page.addEventListener(MAYBE_SAVED, read);
  vi.stubGlobal("window", page);
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect(await saved(() => Promise.reject(new Error("500")))).toBe(false);
  expect(read).not.toHaveBeenCalled();
  expect(await saved(() => Promise.reject(new TypeError("Load failed")))).toBe(
    false,
  );
  expect(read).toHaveBeenCalledOnce();
});

test("what the other phone deleted can't be saved to, and the page is read again", async () => {
  const gone = Object.assign(new Error("in production"), { digest: "GONE" });
  const page = new EventTarget();
  const read = vi.fn();
  page.addEventListener(MAYBE_SAVED, read);
  vi.stubGlobal("window", page);
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect(await said(() => Promise.reject(gone))).toMatch(
    /deleted on another device/,
  );
  await saved(() => Promise.reject(gone));
  expect(read).toHaveBeenCalledOnce();
});

test("after an update it asks to refresh, since trying again never helps", async () => {
  const old = () => Promise.reject(new UnrecognizedActionError("gone"));
  expect(await said(old)).toMatch(/Refresh/);
});

test("anything else can be tried again", async () => {
  const broken = () => Promise.reject(new Error("500"));
  expect(await said(broken)).toBe("That didn’t save. Try again in a moment.");
});
