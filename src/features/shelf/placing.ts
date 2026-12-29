"use client";

import { createContext, useContext } from "react";
import type { Piece } from "./ideas";
import type { Spot } from "./place";

/** A plan that was just let go, shown in its new place while that saves. */
export type Pending = Piece & { id: string; spot: Spot };

export const PlacingContext = createContext<Pending | null>(null);

/** For a day: what is on its way to it, or away from it. */
export const usePending = () => useContext(PlacingContext);
