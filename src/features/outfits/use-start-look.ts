"use client";

import { useParams, useRouter } from "next/navigation";
import { useTransition } from "react";
import { saved } from "@/components/save-failed";
import { leavePlan } from "@/features/plan-panel/come-back";
import { routes } from "@/lib/routes";
import type { OutfitFor } from "./actions";
import { goesUnlessDressed } from "./pick-look/leave-look";
import { startLook } from "./start-look";

/**
 * Starts a look for a plan or a place in a day and goes straight to the stage
 * with it. Nothing is asked first: its name comes from its plan, or from what
 * is put on it. With `replace` the stage takes the place of this step in the
 * browser's history.
 */
export function useStartLook({
  replace = false,
  onStarted,
}: {
  /** From inside the opened plan: Back opens that plan again. */
  replace?: boolean;
  /** Called on the way to the stage, to close what it was started from. */
  onStarted?: () => void;
} = {}) {
  const { spaceKey, tripId } = useParams<{
    spaceKey: string;
    tripId: string;
  }>();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const start = (wornFor: NonNullable<OutfitFor>, who: string | null) => {
    if (pending) return;
    startTransition(async () => {
      let started = "";
      const isSaved = await saved(async () => {
        started = await startLook(spaceKey, tripId, wornFor, who);
      });
      if (!isSaved) return;
      goesUnlessDressed(spaceKey, started);
      onStarted?.();
      const stage = routes.outfit(spaceKey, tripId, started);
      if (replace) {
        // Only now: a sheet to pick a look from doesn't leave the plan.
        if (typeof wornFor === "string") leavePlan(wornFor);
        router.replace(stage);
      } else router.push(stage);
    });
  };
  return { pending, start };
}
