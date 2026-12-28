"use client";

import { unstable_rethrow } from "next/navigation";
import { useEffect, useState } from "react";
import { checkConnection } from "./connection";

const SAVE_FAILED = "save-failed";
/** Fired on the window after every save that worked. */
export const SAVED = "trip-saved";

export function announceSaved() {
  window.dispatchEvent(new Event(SAVED));
}
export const SAVE_FAILED_MESSAGE =
  "That didn’t save. Check your connection and try again.";

/**
 * Runs a save and reports whether it worked. A failure, such as a dropped
 * signal, shows a short notice instead of replacing the screen, so whatever
 * was typed is still there to send again.
 */
export async function saved(save: () => Promise<unknown>): Promise<boolean> {
  try {
    await save();
    announceSaved();
    return true;
  } catch (error) {
    // Moving to another page is how some saves finish; let those through.
    unstable_rethrow(error);
    console.error(error);
    window.dispatchEvent(new Event(SAVE_FAILED));
    // Most failed saves are a lost connection; find out, so the app can say.
    void checkConnection();
    return false;
  }
}

/** The notice itself. Shown once, near the bottom, for a few seconds. */
export function SaveFailedNotice() {
  const [failures, setFailures] = useState(0);

  useEffect(() => {
    const show = () => setFailures((count) => count + 1);
    window.addEventListener(SAVE_FAILED, show);
    return () => window.removeEventListener(SAVE_FAILED, show);
  }, []);

  useEffect(() => {
    if (failures === 0) return;
    const hide = setTimeout(() => setFailures(0), 6000);
    return () => clearTimeout(hide);
  }, [failures]);

  if (failures === 0) return null;
  return (
    <p
      role="alert"
      className="fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md rounded-2xl bg-ink px-4 py-3 text-center text-sm font-medium text-white shadow-lg"
    >
      {SAVE_FAILED_MESSAGE}
    </p>
  );
}
