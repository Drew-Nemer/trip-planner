import { useSyncExternalStore } from "react";

const WIDE = "(min-width: 640px)";

/** Whether there is room for a drop-down, which a phone does not have. */
export function useWide(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const media = window.matchMedia(WIDE);
      media.addEventListener("change", changed);
      return () => media.removeEventListener("change", changed);
    },
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}
