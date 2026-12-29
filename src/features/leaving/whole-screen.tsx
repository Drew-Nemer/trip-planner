"use client";

import { type ReactNode, useEffect, useRef } from "react";

/** Where notices show: above the shelf and the button, which stay in reach. */
const FOOT = "12.5rem";

/**
 * Covers the trip's frame, and keeps the keyboard and screen readers out of
 * what is covered for as long as this is the page being looked at.
 */
export function WholeScreen({ children }: { children: ReactNode }) {
  const screen = useRef<HTMLElement>(null);
  useEffect(() => {
    const beside = [...(screen.current?.parentElement?.children ?? [])].filter(
      (one) => one !== screen.current && !one.hasAttribute("inert"),
    );
    for (const one of beside) one.setAttribute("inert", "");
    const { style } = document.documentElement;
    style.setProperty("--frame-bottom", FOOT);
    return () => {
      style.removeProperty("--frame-bottom");
      for (const one of beside) one.removeAttribute("inert");
    };
  }, []);
  return (
    <main
      ref={screen}
      data-edge
      className="fixed inset-0 z-30 overflow-x-hidden overflow-y-auto overscroll-contain bg-[#4c54a3]"
    >
      {children}
    </main>
  );
}
