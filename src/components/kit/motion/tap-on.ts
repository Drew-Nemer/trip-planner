"use client";

/** What has the cursor after a tap on it or in it. In Safari no button does. */
const TAKES_CURSOR = "input, textarea, select, [tabindex]";

/**
 * Taps on something, for a finger whose tap the browser has given up. It
 * hears of what a real tap brings, in the same order, so whoever listens for
 * one can't tell them apart.
 */
export function tapOn(target: Element, { clientX, clientY }: Touch) {
  if (!target.isConnected || target.closest(":disabled")) return;
  const tell = (type: string) =>
    target.dispatchEvent(
      new MouseEvent(type, {
        ...{ clientX, clientY, detail: 1, view: window },
        ...{ bubbles: true, cancelable: true, composed: true },
      }),
    );
  if (tell("mousedown")) moveCursor(target.closest(TAKES_CURSOR));
  tell("mouseup");
  tell("click");
}

function moveCursor(to: HTMLElement | null) {
  const from = document.activeElement;
  if (to === from) return;
  // This is what sends the keyboard away.
  if (!to) return (from as HTMLElement | null)?.blur();
  to.focus({ preventScroll: true });
  // Or Safari marks all the words, and the next letter replaces them.
  const isTyped =
    to instanceof HTMLInputElement || to instanceof HTMLTextAreaElement;
  if (isTyped && to.selectionStart !== null) {
    to.setSelectionRange(to.value.length, to.value.length);
  }
}
