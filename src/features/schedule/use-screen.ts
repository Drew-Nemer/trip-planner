"use client";

import { useSyncExternalStore } from "react";

const PHONE = "(max-width: 47.99rem)";

function onMedia(changed: () => void) {
  const media = window.matchMedia(PHONE);
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
}

/** Whether this is a phone, drawn for the server's guess until it is known. */
export function useIsPhone(onServer: boolean): boolean {
  return useSyncExternalStore(
    onMedia,
    () => window.matchMedia(PHONE).matches,
    () => onServer,
  );
}

function onResize(changed: () => void) {
  window.addEventListener("resize", changed);
  return () => window.removeEventListener("resize", changed);
}

/** How large the window is, or the size the drawing was made for. */
export function useWindowSize(isPhone: boolean) {
  const width = useSyncExternalStore(
    onResize,
    () => document.documentElement.clientWidth,
    () => (isPhone ? 390 : 1280),
  );
  const height = useSyncExternalStore(
    onResize,
    () => window.innerHeight,
    () => (isPhone ? 844 : 800),
  );
  return { width, height };
}
