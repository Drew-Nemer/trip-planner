"use client";

import { createContext, useContext } from "react";

/** The tray of ideas: how many wait in it, and a way to bring it up. */
export type Tray = { count: number; isOpen: boolean; toggle: () => void };

export const TrayContext = createContext<Tray | null>(null);

/** Null on a page that has no tray. */
export const useTray = () => useContext(TrayContext);
