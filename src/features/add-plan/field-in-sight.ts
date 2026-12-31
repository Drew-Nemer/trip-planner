import { type RefObject, useEffect } from "react";
import { cursorLast } from "@/components/kit/motion/tap-on";

/** What brings a phone's keyboard up. A date or a tick has none. */
const TYPED_IN =
  "textarea, input:is(:not([type]), [type=text], [type=search], [type=url], [type=tel], [type=email], [type=number])";

/** Air between the field and an edge the panel sets no `scroll-padding` for. */
const AIR = 16;

/**
 * Shows the field being typed in, in a panel that `useAboveKeyboard` keeps
 * above the phone's keyboard.
 *
 * Left alone, Safari pushes the whole page up to show a tapped field, the
 * panel with it, and in an app on the Home Screen it does not say in time how
 * far (WebKit bug 237851). The top of the panel, with Done, then stood behind
 * the clock, or its foot, with Save, behind the keyboard. So the field is
 * given the cursor without any scrolling, also by the arrows above the
 * keyboard, and only the panel rolls: until the field is clear of its edges
 * and of the buttons that stick there, by the panel's `scroll-padding`.
 *
 * Focusing once more as the field before lets go is how React Aria's
 * `usePreventScroll` keeps Safari still.
 */
export function useFieldInSight(
  panel: RefObject<HTMLElement | null>,
  isOpen: boolean,
) {
  useEffect(() => {
    const card = panel.current;
    if (!card || !isOpen) return;

    const roll = () => {
      const field = document.activeElement;
      if (!card.contains(field) || !field?.matches(TYPED_IN)) return;
      const { top, bottom } = field.getBoundingClientRect();
      const edges = card.getBoundingClientRect();
      const air = getComputedStyle(card);
      const over = Number.parseFloat(air.scrollPaddingTop) || AIR;
      const under = Number.parseFloat(air.scrollPaddingBottom) || AIR;
      const below = bottom + under - edges.bottom;
      const above = edges.top + over - top;
      if (below > 0) card.scrollTop += below;
      else if (above > 0) card.scrollTop -= above;
    };
    const sized = new ResizeObserver(roll);
    sized.observe(card);
    card.addEventListener("focusin", roll);

    const isTouched = matchMedia("(pointer: coarse)").matches;
    // On the window, so that whoever listens for the field that lets go has
    // heard of it before the next one has the cursor.
    const focusStill = ({ relatedTarget: next }: FocusEvent) => {
      if (!(next instanceof HTMLElement) || !card.contains(next)) return;
      if (!next.matches(TYPED_IN)) return;
      next.focus({ preventScroll: true });
      // The browser now leaves out what the tap would have done, and in a note
      // the cursor stood in front of all the words. The next tap moves it. A
      // number that marks itself, to be typed over, stays marked.
      const { selectionStart, selectionEnd } = next as HTMLTextAreaElement;
      if (selectionStart === selectionEnd) cursorLast(next);
    };
    // With nothing focused, as after the tick above the keyboard, there is
    // nothing that lets go. So the panel has the cursor for that moment.
    const holdFocus = ({ target }: MouseEvent) => {
      if (card.contains(document.activeElement)) return;
      if (
        !(target instanceof Element) ||
        !target.closest("label, input, textarea")
      )
        return;
      card.focus({ preventScroll: true });
    };
    if (isTouched) {
      window.addEventListener("focusout", focusStill);
      card.addEventListener("mousedown", holdFocus, true);
    }
    return () => {
      sized.disconnect();
      card.removeEventListener("focusin", roll);
      window.removeEventListener("focusout", focusStill);
      card.removeEventListener("mousedown", holdFocus, true);
    };
  }, [panel, isOpen]);
}
