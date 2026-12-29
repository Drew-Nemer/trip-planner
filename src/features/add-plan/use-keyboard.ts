import { type RefObject, useEffect } from "react";

/**
 * Keeps a panel at the foot of the screen above the phone's keyboard, which
 * covers the page without making it any smaller. Sets `--keyboard` to what it
 * takes, and `--seen` to the height that is left.
 */
export function useAboveKeyboard(panel: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const seen = window.visualViewport;
    if (!seen) return;
    const measure = () => {
      const { innerHeight } = window;
      // Zooming in with two fingers makes it smaller too, and is no keyboard.
      const covered =
        seen.scale > 1.05
          ? 0
          : Math.max(0, innerHeight - seen.height - seen.offsetTop);
      const style = panel.current?.style;
      style?.setProperty("--keyboard", `${Math.round(covered)}px`);
      style?.setProperty("--seen", `${Math.round(innerHeight - covered)}px`);
    };
    measure();
    seen.addEventListener("resize", measure);
    seen.addEventListener("scroll", measure);
    return () => {
      seen.removeEventListener("resize", measure);
      seen.removeEventListener("scroll", measure);
    };
  }, [panel]);
}
