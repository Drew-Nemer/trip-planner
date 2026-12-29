"use client";

import { useEffect } from "react";
import { leaveLook } from "./actions";

/** Coming straight back, or being drawn again, is not leaving. */
const GONE_MS = 1200;
const leaving = new Map<string, ReturnType<typeof setTimeout>>();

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
    return () => {
      leaving.set(
        outfitId,
        setTimeout(() => {
          leaving.delete(outfitId);
          // Without signal it stays, and is used the next time.
          leaveLook(spaceKey, outfitId).catch(() => {});
        }, GONE_MS),
      );
    };
  }, [spaceKey, outfitId]);
  return null;
}
