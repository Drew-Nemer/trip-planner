"use client";

import { type RefObject, useCallback, useEffect, useRef } from "react";
import type { Background } from "./background";
import type { Camera } from "./project";

/**
 * Puts the map behind the route, once its code and its first piece are there.
 * Without signal, or on a device that cannot draw it, the paper stays as it
 * is, and it tries again as soon as there is signal. The answer looks where a
 * camera looks.
 */
export function useBackground(
  holder: RefObject<HTMLDivElement | null>,
  camera: RefObject<Camera | null>,
  /** The stage knows how large it is, and where to look. */
  isReady: boolean,
): (camera: Camera) => void {
  const drawn = useRef<Background | null>(null);

  useEffect(() => {
    if (!isReady) return;
    let isHere = true;
    let isSeen = false;
    const clear = () => {
      drawn.current?.remove();
      drawn.current = null;
      holder.current?.removeAttribute("data-seen");
    };
    const start = async () => {
      if (isSeen) return;
      clear();
      try {
        const { drawBackground } = await import("./background");
        const [box, looksAt] = [holder.current, camera.current];
        if (!isHere || drawn.current || !box || !looksAt) return;
        drawn.current = drawBackground(box, looksAt, () => {
          isSeen = true;
          box.setAttribute("data-seen", "");
        });
      } catch {
        // The route stands on plain paper.
      }
    };
    void start();
    window.addEventListener("online", start);
    return () => {
      isHere = false;
      window.removeEventListener("online", start);
      clear();
    };
  }, [holder, camera, isReady]);

  return useCallback((next: Camera) => drawn.current?.show(next), []);
}
