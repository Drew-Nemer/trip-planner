"use client";

import { useEffect } from "react";
import { leaveLook } from "./actions";

/** Coming straight back, or being drawn again, is not leaving. */
const GONE_MS = 1200;
const leaving = new Map<string, ReturnType<typeof setTimeout>>();

/** Whether the address still leads to the stage of this look. */
const isOnStage = (outfitId: string) =>
  new URLSearchParams(window.location.search).get("look") === outfitId;

/**
 * A look with nothing on goes once she is somewhere else. Called as soon as
 * one is started, because a quick tap on the menu leaves before the stage is
 * there to notice.
 */
export function goesWhenLeft(spaceKey: string, outfitId: string) {
  clearTimeout(leaving.get(outfitId));
  leaving.set(
    outfitId,
    setTimeout(() => {
      leaving.delete(outfitId);
      if (isOnStage(outfitId)) goesWhenLeft(spaceKey, outfitId);
      // Without signal it stays, and is used the next time.
      else leaveLook(spaceKey, outfitId).catch(() => {});
    }, GONE_MS),
  );
}

/**
 * On the stage of a look with nothing on: when she leaves it like that, the
 * look goes too, so that looking in leaves nothing behind.
 */
export function LeavesNothing({
  spaceKey,
  outfitId,
}: {
  spaceKey: string;
  outfitId: string;
}) {
  useEffect(() => {
    clearTimeout(leaving.get(outfitId));
    leaving.delete(outfitId);
    return () => goesWhenLeft(spaceKey, outfitId);
  }, [spaceKey, outfitId]);
  return null;
}
