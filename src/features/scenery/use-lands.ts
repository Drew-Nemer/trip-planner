"use client";

import { startTransition, useOptimistic } from "react";
import { saved } from "@/components/save-failed";
import type { Land } from "@/features/pictures/lands";
import type { Scene } from "@/features/pictures/scenery";
import { pickScenery } from "./actions";

/** Picks a scenery for one land, or lets the app pick again. */
export type PickScenery = (land: Land, scene: Scene | null) => void;

/**
 * The lands of a trip, and the way to pick another scenery for one. The world
 * changes at once, and changes back when it could not be saved.
 */
export function useLands(
  spaceKey: string,
  tripId: string,
  lands: Land[],
): [Land[], PickScenery] {
  const [shown, change] = useOptimistic(
    lands,
    (now, { stop, scene }: { stop: string | null; scene: Scene | null }) =>
      now.map((land) =>
        land.stop === stop
          ? { ...land, scene: scene ?? land.suits[0], picked: scene !== null }
          : land,
      ),
  );
  return [
    shown,
    ({ stop }, scene) =>
      startTransition(async () => {
        change({ stop, scene });
        await saved(() => pickScenery(spaceKey, tripId, stop, scene));
      }),
  ];
}
