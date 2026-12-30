"use client";

import { createContext, type ReactNode, useContext } from "react";
import type { StillOpen } from "./open";
import { OpenMark } from "./open-mark";

const OpenPlans = createContext<Record<string, StillOpen>>({});

/** What is still open about each plan of a page, by the plan's id. */
export function StillOpenPlans({
  open,
  children,
}: {
  open: Record<string, StillOpen>;
  children: ReactNode;
}) {
  return <OpenPlans value={open}>{children}</OpenPlans>;
}

/** What is still open, anywhere in `PlanPanels`. */
export const useStillOpen = () => useContext(OpenPlans);

/** The symbol for a plan anywhere in `PlanPanels`, or nothing. */
export function MarkIfOpen({
  planId,
  className,
}: {
  planId: string;
  className?: string;
}) {
  const open = useStillOpen()[planId];
  return open ? <OpenMark words={open.words} className={className} /> : null;
}
