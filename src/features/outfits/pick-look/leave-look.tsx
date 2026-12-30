"use client";

import { useEffect } from "react";
import { leaveLook } from "./actions";

/** Coming straight back, or being drawn again, is not leaving. */
const GONE_MS = 1200;
/** On a bad line the stage can take this long to come. */
const ON_ITS_WAY_MS = 60_000;
const leaving = new Map<string, ReturnType<typeof setTimeout>>();

/** Whether the address still leads to the stage of this look. */
const isOnStage = (outfitId: string) =>
  new URLSearchParams(window.location.search).get("look") === outfitId;

/**
 * A look with nothing on goes once she is somewhere else. `isWaiting` says
 * that its stage may still be on its way to her.
 */
function goesWhenLeft(
  spaceKey: string,
  outfitId: string,
  isWaiting: () => boolean = () => false,
) {
  clearTimeout(leaving.get(outfitId));
  leaving.set(
    outfitId,
    setTimeout(() => {
      leaving.delete(outfitId);
      if (isOnStage(outfitId) || isWaiting()) {
        goesWhenLeft(spaceKey, outfitId, isWaiting);
      } else {
        // Without signal it stays, and is used the next time.
        leaveLook(spaceKey, outfitId).catch(() => {});
      }
    }, GONE_MS),
  );
}

/**
 * The same for a look that was just started, because a quick tap on the menu
 * leaves before its stage is there to notice. While she is still where she
 * started it, the stage is only slow, and the look has to be there for it.
 */
export function goesUnlessDressed(spaceKey: string, outfitId: string) {
  const { pathname } = window.location;
  const until = Date.now() + ON_ITS_WAY_MS;
  goesWhenLeft(
    spaceKey,
    outfitId,
    () => window.location.pathname === pathname && Date.now() < until,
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
