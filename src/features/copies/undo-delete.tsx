"use client";

import { useSearchParams } from "next/navigation";
import { startTransition, useEffect } from "react";
import { toast } from "@/components/kit/toast";
import { saved } from "@/components/save-failed";
import { useSeenTrip } from "@/features/support/seen-trip";
import { bringTripBack } from "./actions";

/** Long enough to notice that it was the wrong trip. */
const UNDO_MS = 12_000;

/** Puts a trip back and opens it. Says so when no copy has it any more. */
export async function bringBack(spaceKey: string, tripId: string) {
  await saved(async () => {
    const result = await bringTripBack(spaceKey, tripId);
    if (!result.ok) toast(result.error, { tone: "problem" });
  });
}

/** After a trip was deleted: says so on the list of trips, and offers Undo. */
export function UndoDelete({ spaceKey }: { spaceKey: string }) {
  const tripId = useSearchParams().get("deleted") ?? undefined;
  const name = useSeenTrip(tripId)?.name;
  useEffect(() => {
    if (!tripId) return;
    toast(`${name ?? "The trip"} was deleted`, {
      duration: UNDO_MS,
      action: {
        label: "Undo",
        onClick: () => startTransition(() => bringBack(spaceKey, tripId)),
      },
    });
    // Said once: not again when the page is opened from the history.
    window.history.replaceState(null, "", window.location.pathname);
  }, [spaceKey, tripId, name]);
  return null;
}
