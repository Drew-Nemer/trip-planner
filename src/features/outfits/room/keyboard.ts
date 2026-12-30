"use client";

import { type FocusEvent, useEffect, useEffectEvent, useRef } from "react";

/** Everything a keyboard can stand on. */
const STOPS =
  'button:not(:disabled), input:not(:disabled), [role="button"], [tabindex="0"]';
/** What says of a stop, or inside it, which piece it is about. */
const PIECE = "[data-tile], [data-hanger], [data-piece]";

const pieceAt = (stop: Element) => {
  const about = stop.matches(PIECE)
    ? stop
    : stop.querySelector<HTMLElement>(PIECE);
  const { tile, hanger, piece } = (about as HTMLElement | null)?.dataset ?? {};
  return tile ?? hanger ?? piece;
};
const stopsIn = (part: ParentNode) =>
  [...part.querySelectorAll<HTMLElement>(STOPS)].filter(
    (stop) => stop.checkVisibility() && !stop.closest("[inert]"),
  );

/** Where the keyboard was: which piece, in which part of the room, how far along. */
type Stood = { stop: Element; piece?: string; part: Element; at: number };

/**
 * A piece that is put on, taken off or packed leaves the place where it was
 * picked, and the keyboard would start again at the top of the page. It goes
 * on with the same piece if that is still in this part of the room, else with
 * the one that took its place, else with the bag, which opens and closes.
 */
function goOn({ piece, part, at }: Stood) {
  const near = part.isConnected ? stopsIn(part) : [];
  const next =
    near.find((stop) => piece && pieceAt(stop) === piece) ??
    near[Math.min(at, near.length - 1)] ??
    document.querySelector<HTMLElement>("[data-bag-open]") ??
    document.querySelector<HTMLElement>("button[data-bag]");
  next?.focus({ preventScroll: true });
}

/**
 * The room for a keyboard: it keeps its place when what it stood on is gone,
 * and Ctrl or Cmd and Z undoes. Goes on whatever is around the room.
 */
export function useKeyboard(undo: (() => void) | undefined) {
  const stood = useRef<Stood | null>(null);
  useEffect(() => {
    const last = stood.current;
    if (!last || last.stop.isConnected) return;
    stood.current = null;
    if (document.activeElement === document.body) goOn(last);
  });

  const press = useEffectEvent((event: KeyboardEvent) => {
    const { target } = event;
    if (
      !undo ||
      event.defaultPrevented ||
      event.key.toLowerCase() !== "z" ||
      !(event.ctrlKey || event.metaKey) ||
      event.shiftKey ||
      event.altKey ||
      // In a field it undoes the typing, and over the room it belongs to that.
      (target instanceof Element &&
        target.closest('input[type="text"], input:not([type]), textarea')) ||
      document.querySelector("dialog[open]")
    )
      return;
    event.preventDefault();
    undo();
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => press(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  return {
    onFocusCapture: ({ target }: FocusEvent<HTMLElement>) => {
      // A finger or a mouse has no place to lose.
      const part = target.closest('section, [role="dialog"]');
      const at = part ? stopsIn(part).indexOf(target) : -1;
      stood.current =
        target.matches(":focus-visible") && target.matches(STOPS)
          ? {
              stop: target,
              piece: pieceAt(target),
              part: part ?? target,
              at: Math.max(at, 0),
            }
          : null;
    },
  };
}
