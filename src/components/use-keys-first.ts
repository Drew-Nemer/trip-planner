import { type PointerEvent, useCallback, useRef } from "react";
import { settleTaps } from "./double-tap";

/**
 * On a phone, a tap beside a panel while something is typed in it only puts
 * the keyboard away. A finger that misses a small key or button by a little
 * must not close what she is in the middle of. The next tap beside it closes.
 *
 *     const keys = useKeysFirst();
 *     <dialog
 *       onPointerDownCapture={keys.look}
 *       onClick={(event) => {
 *         if (event.target !== dialog.current || keys.wereUp()) return;
 *         close();
 *       }}
 *     >
 */
export function useKeysFirst() {
  const typedIn = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  /** For the moment the finger comes down: by the click the focus may be gone. */
  const look = useCallback((event: PointerEvent) => {
    const at = document.activeElement;
    const isTyping =
      event.pointerType === "touch" &&
      (at instanceof HTMLInputElement || at instanceof HTMLTextAreaElement) &&
      // Not a tick or a slider.
      at.matches(":read-write") &&
      at.value.trim() !== "";
    typedIn.current = isTyping ? at : null;
  }, []);
  /** Puts the keyboard away if it was up, and says whether it was. */
  const wereUp = useCallback(() => {
    const at = typedIn.current;
    typedIn.current = null;
    at?.blur();
    // Twice in a hurry is still only the keyboard.
    if (at) settleTaps();
    return at !== null;
  }, []);
  return { look, wereUp };
}
