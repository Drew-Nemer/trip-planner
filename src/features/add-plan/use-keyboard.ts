import { type RefObject, useEffect } from "react";

/**
 * Keeps a panel at the foot of the screen above the phone's keyboard, which
 * covers the page without making it any smaller. Sets `--keyboard` to what it
 * takes, `--seen` to the height above it, and `--in-view` to what of that is
 * in sight: less, once Safari has pushed the page up to show a field. It
 * measures as the panel opens: while a page loads it can be wider than the
 * screen for a moment, and what is out of sight then is no keyboard.
 * `--panel-height` is its own, for the notices that stand above it.
 */
export function useAboveKeyboard(
  panel: RefObject<HTMLElement | null>,
  isOpen: boolean,
) {
  useEffect(() => {
    const seen = window.visualViewport;
    if (!seen || !isOpen) return;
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
      const inView = seen.scale > 1.05 ? innerHeight : seen.height;
      style?.setProperty("--in-view", `${Math.round(inView)}px`);
    };
    measure();
    window.addEventListener("resize", measure);
    seen.addEventListener("resize", measure);
    seen.addEventListener("scroll", measure);
    const sized = new ResizeObserver(([{ target }]) => {
      if (!(target instanceof HTMLElement)) return;
      target.style.setProperty("--panel-height", `${target.offsetHeight}px`);
    });
    if (panel.current) sized.observe(panel.current);
    return () => {
      sized.disconnect();
      window.removeEventListener("resize", measure);
      seen.removeEventListener("resize", measure);
      seen.removeEventListener("scroll", measure);
    };
  }, [panel, isOpen]);
}
