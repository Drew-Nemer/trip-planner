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
    const card = panel.current;
    if (!card || !isOpen) return;
    const sized = new ResizeObserver(() => {
      const field = document.activeElement;
      if (!card.contains(field) || !field?.matches("input, textarea")) return;
      const { top, bottom } = field.getBoundingClientRect();
      const edges = card.getBoundingClientRect();
      const below = bottom + AIR - edges.bottom;
      const above = edges.top + AIR - top;
      if (below > 0) card.scrollTop += below;
      else if (above > 0) card.scrollTop -= above;
    });
    sized.observe(card);
    return () => sized.disconnect();
  }, [panel, isOpen]);
}
