import { type RefObject, useEffect } from "react";

/** Air between the field and the edge of the panel. */
const AIR = 16;

/**
 * Once the phone's keyboard is up the panel is lower, and the field that was
 * tapped can be below its edge. This rolls the panel until the field shows.
 */
export function useFieldInSight(
  panel: RefObject<HTMLElement | null>,
  isOpen: boolean,
) {
  useEffect(() => {
    const seen = window.visualViewport;
    if (!seen || !isOpen) return;
    let frame = 0;
    const show = () => {
      cancelAnimationFrame(frame);
      // The panel takes its new height first.
      frame = requestAnimationFrame(() => {
        const field = document.activeElement;
        if (!panel.current?.contains(field)) return;
        if (!field?.matches("input, textarea")) return;
        const { top, bottom } = field.getBoundingClientRect();
        const card = panel.current.getBoundingClientRect();
        const below = bottom + AIR - card.bottom;
        const above = card.top + AIR - top;
        if (below > 0) panel.current.scrollTop += below;
        else if (above > 0) panel.current.scrollTop -= above;
      });
    };
    seen.addEventListener("resize", show);
    return () => {
      cancelAnimationFrame(frame);
      seen.removeEventListener("resize", show);
    };
  }, [panel, isOpen]);
}
