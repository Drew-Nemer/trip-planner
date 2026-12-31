"use client";

import {
  unstable_isUnrecognizedActionError as isOfAnOldVersion,
  unstable_rethrow,
} from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { begin } from "@/features/support/underway";
import { isGone } from "@/lib/gone";
import { checkConnection, isConnected } from "./connection";
import { currentToast, subscribeToasts } from "./kit/toast-store";

const SAVE_FAILED = "save-failed";
/** Fired on the window after every save that worked. */
export const SAVED = "trip-saved";

/**
 * Fired on the window when a save got no answer, so it may be there, and when
 * what it was for isn't. Either way the page is behind.
 */
export const MAYBE_SAVED = "trip-maybe-saved";

const LAST_SAVE = "last-save";

export function announceSaved() {
  try {
    sessionStorage.setItem(LAST_SAVE, String(Date.now()));
  } catch {
    // Refused in some private windows.
  }
  window.dispatchEvent(new Event(SAVED));
}

/** When something was last saved here. A copy from before that lacks it. */
export function lastSave(): number {
  try {
    return Number(sessionStorage.getItem(LAST_SAVE));
  } catch {
    return 0;
  }
}

export const SAVE_FAILED_MESSAGE =
  "That didn’t save. Check your connection and try again.";

/** There was no signal to send it with. */
class NoSignal extends Error {}
/** It was sent, and then the signal went. It may have arrived. */
class NoAnswer extends Error {}

/** A request that got no answer is a TypeError in every browser. */
const mayBeSaved = (error: unknown) =>
  error instanceof NoAnswer || error instanceof TypeError;

/** What went wrong with a save, in words for the person who made it. */
export function whyNotSaved(error: unknown): string {
  // It may well have arrived, and not everything can be saved twice.
  if (mayBeSaved(error)) {
    return "The signal went, so this may not be saved. Look before you try again.";
  }
  if (error instanceof NoSignal) {
    return "No signal, so this isn’t saved. Try again once you’re connected.";
  }
  if (isGone(error)) {
    return "That was deleted on another device, so there is nothing to save to.";
  }
  // The page is older than the app that answers. Trying again never helps.
  if (isOfAnOldVersion(error)) {
    return "The app was just updated, so this isn’t saved. Refresh, then try again.";
  }
  return "That didn’t save. Try again in a moment.";
}

/** Whether it was the signal: there was none, or it went on the way. */
export const isSignalGone = (error: unknown) =>
  error instanceof NoSignal || mayBeSaved(error);

let lastGivenUp = 0;
/**
 * Whether a save was given up on since then. Its answer may still come, but
 * whoever sent it has read by now that it may not be saved.
 */
export const gaveUpSince = (at: number) => lastGivenUp >= at;

/** How often a save that takes long is checked on. */
const CHECK_MS = 6000;
/** A photo on its way can fill a slow line, so one missed answer means little. */
const MOST_MISSED = 3;

/**
 * Runs a save, unless there is no signal to run it with, and stops waiting
 * for one whose signal went. Without this, a save on hotel Wi-Fi that answers
 * nothing would say "Saving…" for minutes.
 */
export async function withSignal<Result>(
  save: () => Promise<Result>,
): Promise<Result> {
  if (!isConnected() && !(await checkConnection())) throw new NoSignal();
  const end = begin("saves");
  let timer: ReturnType<typeof setTimeout> | undefined;
  const signalGone = new Promise<never>((_, giveUp) => {
    let missed = 0;
    const check = async () => {
      missed = (await checkConnection()) ? 0 : missed + 1;
      if (missed === MOST_MISSED) {
        lastGivenUp = Date.now();
        giveUp(new NoAnswer());
      } else if (timer) timer = setTimeout(check, CHECK_MS);
    };
    timer = setTimeout(check, CHECK_MS);
  });
  try {
    return await Promise.race([save(), signalGone]);
  } finally {
    end();
    clearTimeout(timer);
    timer = undefined;
  }
}

/**
 * Runs a save and reports whether it worked. A failure, such as a dropped
 * signal, shows a short notice instead of replacing the screen, so whatever
 * was typed is still there to send again.
 */
export const saved = (save: () => Promise<unknown>): Promise<boolean> =>
  savedOr(save, (detail) =>
    window.dispatchEvent(new CustomEvent(SAVE_FAILED, { detail })),
  );

/** The same for what tells of a failure in its own way: `lost` gets the why. */
export async function savedOr(
  save: () => Promise<unknown>,
  lost: (why: string) => unknown,
): Promise<boolean> {
  try {
    await withSignal(save);
    announceSaved();
    return true;
  } catch (error) {
    // Moving to another page is how some saves finish; let those through.
    unstable_rethrow(error);
    console.error(error);
    lost(whyNotSaved(error));
    if (mayBeSaved(error) || isGone(error)) {
      window.dispatchEvent(new Event(MAYBE_SAVED));
    }
    // Most failed saves are a lost connection; find out, so the app can say.
    void checkConnection();
    return false;
  }
}

/**
 * The notice itself. Shown once, near the bottom, for a few seconds. An open
 * panel covers the page and mutes everything behind it, so the notice joins
 * the panel and is lifted over it. It stands above a page's tray, like the
 * other notices.
 */
export function SaveFailedNotice() {
  const [failure, setFailure] = useState<{ why: string } | null>(null);
  const notice = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const show = (event: Event) =>
      setFailure({ why: (event as CustomEvent<string>).detail });
    // The next try worked, so there is nothing left to say.
    const hide = () => setFailure(null);
    window.addEventListener(SAVE_FAILED, show);
    window.addEventListener(SAVED, hide);
    // Told again, with a button that helps: once is enough.
    const stop = subscribeToasts(() => {
      if (currentToast()?.tone === "problem") hide();
    });
    return () => {
      stop();
      window.removeEventListener(SAVE_FAILED, show);
      window.removeEventListener(SAVED, hide);
    };
  }, []);

  useEffect(() => {
    if (!failure) return;
    const strip = notice.current;
    // Gone already when the panel it stood on closed in the same moment.
    if (strip?.isConnected && !strip.matches(":popover-open")) {
      strip.showPopover?.();
    }
    const hide = setTimeout(() => setFailure(null), 6000);
    return () => clearTimeout(hide);
  }, [failure]);

  if (!failure) return null;
  const panels = document.querySelectorAll("dialog[open]");
  return createPortal(
    <p
      ref={notice}
      role="alert"
      popover="manual"
      className="fixed inset-x-4 top-auto bottom-[calc(var(--frame-bottom)+var(--tray,0rem)+0.75rem)] z-50 m-0 mx-auto w-auto max-w-md rounded-2xl border-0 bg-ink px-4 py-3 text-center text-sm font-medium text-white shadow-lg"
    >
      {failure.why}
    </p>,
    panels[panels.length - 1] ?? document.body,
  );
}
