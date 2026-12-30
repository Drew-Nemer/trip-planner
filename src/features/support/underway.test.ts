import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("@/components/connection", () => ({
  isConnected: () => true,
  checkConnection: async () => true,
}));

let underway: typeof import("./underway");
let saves: typeof import("@/components/save-failed");

beforeEach(async () => {
  vi.stubGlobal("navigator", {});
  underway = await import("./underway");
  saves = await import("@/components/save-failed");
});
afterEach(() => vi.unstubAllGlobals());

test("a save counts as on its way until it is answered", async () => {
  let answer = () => {};
  const saving = saves.withSignal(
    () => new Promise<void>((done) => (answer = done)),
  );
  await Promise.resolve();
  expect(underway.isSaving()).toBe(true);
  answer();
  await saving;
  expect(underway.isSaving()).toBe(false);
});

test("a save that fails is no longer on its way", async () => {
  const saving = saves.withSignal(() => Promise.reject(new Error("no")));
  await expect(saving).rejects.toThrow("no");
  expect(underway.isSaving()).toBe(false);
});

test("a page that opens is no save", () => {
  const end = underway.begin("taps");
  expect(underway.isSaving()).toBe(false);
  end();
});
