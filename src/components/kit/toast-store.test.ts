import { afterEach, describe, expect, it, vi } from "vitest";
import {
  currentToast,
  dismissToast,
  subscribeToasts,
  TOAST_MS,
  TOAST_WITH_ACTION_MS,
  toast,
} from "./toast-store";

afterEach(() => dismissToast());

describe("toast", () => {
  it("shows one notice at a time, the newest", () => {
    toast("Passport packed");
    toast("Socks packed");
    expect(currentToast()?.text).toBe("Socks packed");
  });

  it("stays longer when there is something to press", () => {
    toast("Link copied");
    expect(currentToast()?.duration).toBe(TOAST_MS);
    toast("Socks packed", { action: { label: "Undo", onClick: () => {} } });
    expect(currentToast()?.duration).toBe(TOAST_WITH_ACTION_MS);
    toast("Link copied", { duration: 9000 });
    expect(currentToast()?.duration).toBe(9000);
  });

  it("tells whoever is listening, until they stop", () => {
    const heard = vi.fn();
    const stop = subscribeToasts(heard);
    toast("Socks packed");
    expect(heard).toHaveBeenCalledTimes(1);
    stop();
    toast("Passport packed");
    expect(heard).toHaveBeenCalledTimes(1);
  });
});

describe("dismissToast", () => {
  it("clears the notice", () => {
    toast("Socks packed");
    dismissToast();
    expect(currentToast()).toBeNull();
  });

  it("leaves a newer notice alone when an older one's time runs out", () => {
    const older = toast("Socks packed");
    toast("Passport packed");
    dismissToast(older);
    expect(currentToast()?.text).toBe("Passport packed");
  });
});
