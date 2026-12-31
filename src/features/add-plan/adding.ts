"use client";

import type { StaticImageData } from "next/image";
import { createContext, useContext } from "react";
import type { Gap, Kind } from "./draft";

/** A question, and what an answer to it sounds like. */
export type Asks = { title: string; example: string };

/** What the panel can add, in the order its pictures stand. */
export const ADDS = ["plan", "look", "pack", "todo"] as const;
export type Adds = (typeof ADDS)[number];

/** What to open the panel on. The rest goes by what was last looked at. */
export type Start = {
  adds?: Adds;
  /** Null for an idea that has no day yet. */
  day?: string | null;
  /** It is only the day in view, and nobody tapped it. */
  isInView?: boolean;
  /** The free time that was tapped. */
  gap?: Gap;
  /** The kind of plan it will be, unless the words say another. */
  kind?: Kind;
  /** For nights without a bed: the day they end. Then it is a stay. */
  stayUntil?: string;
  /** Pastes what was copied as it opens, for a button that says so. */
  paste?: true;
  /** Whose thing or look it will be, by id. */
  who?: string;
  /** The bag things go in, by id. */
  bag?: string;
  /** What it was opened to find out. Stands over the line until it is told. */
  asks?: Asks;
  /** Nothing says what she wants, so it asks that first: Trip's own plus. */
  asksWhat?: true;
};

/** What was asked for, with what was last looked at filled in. */
export type Asked = Start & {
  adds: Adds;
  /** The day in view, if one is known. */
  near?: string;
};

/** Opens the add panel, for a plus anywhere in a trip. */
export const StartContext = createContext<(start?: Start) => void>(() => {});
export const useStartAdding = () => useContext(StartContext);

/** The plan being typed, as its day shows it before it is added. */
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
export const useShownDraft = () => useContext(DraftContext);

/** Between the host and its panel. */
export type Hosting = {
  /** New for each time it opens, and null while it is closed. */
  asked: Asked | null;
  close: () => void;
  show: (draft: ShownDraft | null) => void;
  /** Opens a plan of this page. False where the page can't. */
  openPlan: (planId: string) => boolean;
};
export const HostContext = createContext<Hosting>({
  asked: null,
  close: () => {},
  show: () => {},
  openPlan: () => false,
});

type Open = (planId: string) => void;
/** Lets the panel open the page's plans with this, until what it returns. */
export const OpenerContext = createContext<(open: Open) => () => void>(
  () => () => {},
);
