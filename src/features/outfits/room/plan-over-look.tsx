"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useOpenPlan, usePlanIsOpen } from "@/features/plan-panel/panel-host";
import { noteInAddress } from "@/lib/address";

/** Longer than a browser needs to take a step back. */
const STEP_MS = 300;
const PANEL = "dialog.plan-panel";

const waiting = new Set<(planId: string) => void>();

/**
 * Opens it at once when the plans are still here from the one looked at just
 * before. False when they have to be read first, by going to its address.
 */
export function openOverLook(planId: string): boolean {
  for (const open of waiting) open(planId);
  return waiting.size > 0;
}

/**
 * Opens a plan over the look that is worn to it. Its address stands in for
 * that of the look, so once the plan is closed, the look's comes back.
 */
export function PlanOverLook({
  planId,
  look,
}: {
  planId: string;
  /** The address of the look alone. */
  look: string;
}) {
  const router = useRouter();
  const open = useOpenPlan();
  const isOpen = usePlanIsOpen();
  const [wasOpen, setWasOpen] = useState(false);
  if (isOpen && !wasOpen) setWasOpen(true);

  // The copy kept for no signal may be drawn with a plan nobody asks for now.
  const isAsked = useSearchParams().get("plan") === planId;
  useEffect(() => {
    if (!isAsked) return;
    open(planId);
    // "Outfit" in it can lead to another look, which is this same page.
    return () =>
      document.querySelector<HTMLDialogElement>(`${PANEL}[open]`)?.close();
  }, [open, planId, isAsked]);
  useEffect(() => {
    // Or to the look it lies on. Nothing has to be loaded for that.
    const isHere = (event: MouseEvent) => {
      const link =
        event.target instanceof Element && event.target.closest(`${PANEL} a`);
      if (!link || link.getAttribute("href") !== look) return;
      event.preventDefault();
      link.closest("dialog")?.close();
    };
    document.addEventListener("click", isHere, true);
    return () => document.removeEventListener("click", isHere, true);
  }, [look]);
  useEffect(() => {
    waiting.add(open);
    return () => {
      waiting.delete(open);
    };
  }, [open]);

  useEffect(() => {
    if (isOpen || !wasOpen || !isAsked) return;
    // Closing takes the panel's own step off the history. Before it has, the
    // address would change on that step, and have the plan in it again after.
    const landed = () => {
      noteInAddress({ plan: null });
      next = setTimeout(() => router.replace(look, { scroll: false }));
    };
    let next = setTimeout(landed, STEP_MS);
    const isBack = () => {
      clearTimeout(next);
      landed();
    };
    // A tap that closed the plan to go to Packing goes there, not here.
    const goesOn = ({ target }: MouseEvent) => {
      if (!(target instanceof Element && target.closest("a"))) return;
      noteInAddress({ plan: null });
      clearTimeout(next);
    };
    window.addEventListener("popstate", isBack, { once: true });
    document.addEventListener("click", goesOn, true);
    return () => {
      clearTimeout(next);
      window.removeEventListener("popstate", isBack);
      document.removeEventListener("click", goesOn, true);
    };
  }, [isOpen, wasOpen, isAsked, router, look]);
  return null;
}
