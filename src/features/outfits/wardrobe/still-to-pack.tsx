"use client";

import type { ComponentProps } from "react";
import type { ToPack as Piece } from "@/features/board/stops";
import { stillToPack } from "@/features/offline/ticks";
import { useTicks } from "@/features/offline/use-ticks";
import { ToPack } from "./to-pack";

/** What is still to pack of a look, ticks made on this phone included. */
export function StillToPack({
  spaceKey,
  pieces,
  ...drawn
}: Omit<ComponentProps<typeof ToPack>, "pieces"> & {
  spaceKey: string;
  pieces: Piece[];
}) {
  const { ticks } = useTicks(spaceKey);
  return <ToPack {...drawn} pieces={stillToPack(pieces, ticks, "out")} />;
}
