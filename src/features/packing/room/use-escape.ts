import { useEffect, useEffectEvent } from "react";

/** A panel, a menu, or a thing in the hand: Escape is for those. */
const OVER_THE_PAGE =
  "dialog[open], [data-radix-popper-content-wrapper], [data-carrying]";

/** Escape leaves what is open on the page, once nothing lies over that. */
export function useEscape(onEscape: (() => void) | null) {
  const leave = useEffectEvent(() => onEscape?.());
  useEffect(() => {
    // Heard first: a menu that this closes is gone by the time others hear it.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing) return;
      const isTyping =
        event.target instanceof Element && event.target.closest("input");
      if (!isTyping && !document.querySelector(OVER_THE_PAGE)) leave();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
}
