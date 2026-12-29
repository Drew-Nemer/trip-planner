"use client";

import type { StaticImageData } from "next/image";
import { createContext, useContext } from "react";
import type { Slot } from "./draft";

/** The plan being typed, as the day shows it before it is added. */
export type ShownDraft = {
  day: string;
  /** Minutes after midnight, or null with no time. */
  at: number | null;
  until: number | null;
  name: string;
  /** Under the name: "1 hour". */
  detail: string;
  picture: StaticImageData;
  /** The outfit picked for it, if one was. */
  outfit: string | null;
};

export type Adding = {
  draft: ShownDraft | null;
  /** Opens the panel that adds, in a gap or for the day in view. */
  start: (gap?: Slot & { day: string }) => void;
};

export const AddingContext = createContext<Adding>({
  draft: null,
  start: () => {},
});

/** For a day, which shows the plan being typed and starts one in a gap. */
export const useAdding = () => useContext(AddingContext);
