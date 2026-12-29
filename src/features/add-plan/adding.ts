"use client";

import type { StaticImageData } from "next/image";
import { createContext, useContext } from "react";
import type { Gap } from "./draft";

/** What the add panel can add, in the order its pictures stand. */
export const ADDS = ["plan", "look", "pack", "todo"] as const;
export type Adds = (typeof ADDS)[number];

/** What the panel opens on. Left out, it goes by what was last looked at. */
export type Start = {
  adds?: Adds;
  day?: string;
  /** The free time that was tapped. */
  gap?: Gap;
};

/** Opens the add panel. For a plus anywhere in a trip. */
export const StartContext = createContext<(start?: Start) => void>(() => {});
export const useStartAdding = () => useContext(StartContext);

/** The plan being typed, as the day shows it before it is added. */
export type ShownDraft = {
  day: string;
  /** Minutes after midnight, or null with no time. */
  at: number | null;
  until: number | null;
  name: string;
  /** Under the name: "4:00 PM, 1 hour". */
  detail: string;
  picture: StaticImageData;
};

export const DraftContext = createContext<ShownDraft | null>(null);
/** For a day, which shows the plan being typed where it would go. */
export const useShownDraft = () => useContext(DraftContext);

/** Between the host and its panel. */
export type Hosting = {
  /** What was asked for, new for each time it opens. Null while closed. */
  asked: Start | null;
  close: () => void;
  show: (draft: ShownDraft | null) => void;
};
export const HostContext = createContext<Hosting>({
  asked: null,
  close: () => {},
  show: () => {},
});
