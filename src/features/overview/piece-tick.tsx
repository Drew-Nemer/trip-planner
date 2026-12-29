"use client";

import { CheckToggle } from "@/components/check-toggle";
import { withTicks } from "@/features/offline/ticks";
import { useTicks } from "@/features/offline/use-ticks";
import type { PackingItem } from "@/lib/database.types";

/** A piece of a look with its packing tick, which needs no signal. */
export function PieceTick({
  spaceKey,
  piece,
}: {
  spaceKey: string;
  piece: Pick<PackingItem, "id" | "name" | "packed" | "packed_at">;
}) {
  const { ticks, tick } = useTicks(spaceKey);
  const [{ packed }] = withTicks([piece], ticks, "out");
  return (
    <>
      <CheckToggle
        kept
        checked={packed}
        onChange={async (next) => tick([piece.id], next)}
        label={`${piece.name} packed`}
      />
      <span className={packed ? "text-muted-foreground line-through" : ""}>
        {piece.name}
      </span>
    </>
  );
}
