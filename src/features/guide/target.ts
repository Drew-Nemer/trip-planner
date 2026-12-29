import type { Marker } from "./guides";

/**
 * The control that carries a marker and is on screen now, or null. A layout
 * that is switched off at this screen size is still in the page, so the one
 * that actually takes up room is the one that counts.
 */
export function findTarget(marker: Marker): HTMLElement | null {
  const marked = document.querySelectorAll<HTMLElement>(
    `[data-tour~="${marker}"]`,
  );
  return [...marked].find((el) => el.getClientRects().length > 0) ?? null;
}

/** Whether a control stays put when the page scrolls, like the bar on a phone. */
function isPinned(el: HTMLElement): boolean {
  for (let node: HTMLElement | null = el; node; node = node.parentElement) {
    if (getComputedStyle(node).position === "fixed") return true;
  }
  return false;
}

/** Room kept clear above a control, and below it for the note and the bar. */
const CLEAR_TOP = 72;
const CLEAR_BOTTOM = 220;

/** Whether none of a control can be seen, because the page has moved under it. */
export function isOffScreen(el: HTMLElement): boolean {
  const box = el.getBoundingClientRect();
  return box.bottom <= 0 || box.top >= window.innerHeight;
}

/** Scrolls a control to the middle of the screen unless it already sits well. */
export function bringIntoView(el: HTMLElement): void {
  if (isPinned(el)) return;
  const box = el.getBoundingClientRect();
  const sitsWell =
    box.top >= CLEAR_TOP && box.bottom <= window.innerHeight - CLEAR_BOTTOM;
  if (!sitsWell) el.scrollIntoView({ block: "center" });
}

/** Whether a panel is open or someone is in a field, so a note would interrupt. */
export function isOccupied(): boolean {
  return (
    document.querySelector("dialog[open]") !== null ||
    document.activeElement?.matches(
      "input, textarea, select, [contenteditable]",
    ) === true
  );
}
