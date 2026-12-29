"use client";

import type { ToPack } from "@/features/board/stops";
import { stillToPack } from "@/features/offline/ticks";
import { useTicks } from "@/features/offline/use-ticks";

/** How much of a plan's looks is still to pack, ticks made here included. */
export function ToPackTag({
  spaceKey,
  pieces,
  className,
}: {
  spaceKey: string;
  pieces: ToPack[];
  className: string;
}) {
  const { ticks } = useTicks(spaceKey);
  const left = stillToPack(pieces, ticks, "out").length;
  return left > 0 && <span className={className}>{left} to pack</span>;
}
