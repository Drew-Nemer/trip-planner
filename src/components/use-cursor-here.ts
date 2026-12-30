import { type RefObject, useEffect } from "react";

/**
 * Puts the cursor in the one field a page is about, so it can be typed in at
 * once. Only with a mouse: on a phone the keyboard would jump up and cover
 * half of the page before anyone has seen it.
 */
export function useCursorHere(field: RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    if (!matchMedia("(pointer: fine)").matches) return;
    field.current?.focus({ preventScroll: true });
  }, [field]);
}
