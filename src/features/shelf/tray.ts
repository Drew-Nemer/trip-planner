"use client";

import { createContext, useContext, useEffect } from "react";

/** The tray of ideas: how many wait in it, and a way to bring it up. */
export type Tray = { count: number; isOpen: boolean; toggle: () => void };

export const TrayContext = createContext<Tray | null>(null);

/** Null on a page that has no tray. */
export const useTray = () => useContext(TrayContext);

/** Ends an address that opens the days with the ideas up. */
export const IDEAS_UP = "#ideas";

const ASKED = "ideas-asked";

/** Brings the ideas up on the page that is showing, once a menu has closed. */
export const bringUpIdeas = () => {
  setTimeout(() => window.dispatchEvent(new Event(ASKED)), 0);
};

/** Tells the tray when the menu of a trip asks for it, from any page. */
export function useIdeasAsked(bringUp: () => void) {
  useEffect(() => {
    const { hash, pathname, search } = window.location;
    if (hash === IDEAS_UP) {
      // Read once, and gone before the days look for where to open.
      window.history.replaceState(null, "", pathname + search);
      bringUp();
    }
    window.addEventListener(ASKED, bringUp);
    return () => window.removeEventListener(ASKED, bringUp);
  }, [bringUp]);
}
