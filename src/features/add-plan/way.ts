import type { ReactNode } from "react";
import type { StayToFill } from "./stay-to-fill";

/** What was saved, for the line that says so. */
export type Saved = {
  words: string;
  undo?: () => Promise<unknown>;
  /** A booked stay among it, whose confirmation may be added now. */
  stay?: StayToFill | null;
};

/** One of the four things the panel adds: how it is asked for and saved. */
export type Way = {
  /** An example, in the line while it is empty. */
  example: string;
  /** What the line is for a screen reader: "A plan". */
  label: string;
  /** What the button says once it can add. */
  button: string;
  /** It can be added with nothing typed. */
  needsNoWords?: boolean;
  /** At the start of the line: what the words were read as. */
  picture?: ReactNode;
  chips: ReactNode;
  below?: ReactNode;
  /**
   * Saves what stands there now. Null when it goes on somewhere else and
   * there is nothing to say here.
   */
  save: () => Promise<Saved | null>;
  /** Makes room for the next one. Returns what brings this one back. */
  clear: () => () => void;
};
