import { afterEach, describe, expect, it, vi } from "vitest";
import {
  currentToast,
  dismissToast,
  leaveToastBehind,
  subscribeToasts,
  TOAST_MS,
  TOAST_WITH_ACTION_MS,
  toast,
  toastUndo,
  wentOn,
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

describe("leaveToastBehind", () => {
  it("keeps a notice that comes with the page it leads to", () => {
    toast("This is the copy");
    leaveToastBehind();
    expect(currentToast()?.text).toBe("This is the copy");
  });

  it("puts one away once something else was tapped before", () => {
    toast("Socks packed");
    wentOn();
    expect(currentToast()?.text).toBe("Socks packed");
    leaveToastBehind();
    expect(currentToast()).toBeNull();
  });

  it("starts afresh with the next notice", () => {
    toast("Socks packed");
    wentOn();
    toast("Passport packed");
    leaveToastBehind();
    expect(currentToast()?.text).toBe("Passport packed");
  });
});

describe("toastUndo", () => {
  const packed = (undo: () => void) =>
    toastUndo({
      kind: "packed",
      words: (count) => (count === 1 ? "Socks packed" : `${count} packed`),
      undo,
    });

  it("adds up quick ones, and takes them all back, the last one first", () => {
    const back: string[] = [];
    packed(() => back.push("socks"));
    expect(currentToast()?.text).toBe("Socks packed");
    packed(() => back.push("shirt"));
    expect(currentToast()?.text).toBe("2 packed");
    currentToast()?.action?.onClick();
    expect(back).toEqual(["shirt", "socks"]);
  });

  it("starts again once the notice has gone or says something else", () => {
    packed(() => {});
    dismissToast();
    packed(() => {});
    expect(currentToast()?.text).toBe("Socks packed");
    toast("Link copied");
    packed(() => {});
    expect(currentToast()?.text).toBe("Socks packed");
    toastUndo({ kind: "done", words: (count) => `${count} done`, undo() {} });
    expect(currentToast()?.text).toBe("1 done");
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
