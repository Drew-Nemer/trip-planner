"use client";

import type { ComponentProps } from "react";

const HELP_ASKED = "guide:help";

/**
 * Opens Help from anywhere. The Help panel is mounted once for the whole
 * household (see `Guide`), so a button only has to say it was pressed; it
 * needs nothing passed down to it and can sit in any menu or bar.
 */
export function openHelp() {
  window.dispatchEvent(new Event(HELP_ASKED));
}

/** Calls `listener` whenever Help is asked for. Returns how to stop. */
export function onHelpAsked(listener: () => void): () => void {
  window.addEventListener(HELP_ASKED, listener);
  return () => window.removeEventListener(HELP_ASKED, listener);
}

/** A plain button that opens Help. Style it like its neighbours. */
export function HelpButton(props: Omit<ComponentProps<"button">, "onClick">) {
  return <button type="button" {...props} onClick={openHelp} />;
}
