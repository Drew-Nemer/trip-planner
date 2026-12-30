"use client";

import Image from "next/image";
import { type ReactNode, Suspense, use } from "react";
import type { PackingItem } from "@/lib/database.types";
import { slotFor } from "../garments";
import { useRoom } from "./dressing";
import { type Air, forPlan, type Occasion } from "./for-plan";

type Hung = PackingItem & { slot: ReturnType<typeof slotFor> };
export type FirstPieces = {
  /** Three that hang and a pair of shoes, for the plan. */
  first: Hung[];
  /** Everything else she could wear. */
  rest: Hung[];
  /** What they are for: its picture and "For dinner, 28°". */
  heading: ReactNode;
};

/**
 * The closet of a look with nothing on yet begins with what suits the plan
 * and its weather. Until the weather is known, with what suits the plan.
 */
export function ForThePlan({
  occasion,
  children,
}: {
  occasion: Occasion;
  children: (pieces: FirstPieces) => ReactNode;
}) {
  const { closet } = useRoom();
  const pieces = (air: Air | null) =>
    children({
      ...forPlan(
        closet.map((piece) => ({ ...piece, slot: slotFor(piece) })),
        occasion.mood,
        air,
      ),
      heading: <Heading occasion={occasion} air={air} />,
    });
  return (
    <Suspense fallback={pieces(null)}>
      <Known air={occasion.air}>{pieces}</Known>
    </Suspense>
  );
}

function Known({
  air,
  children,
}: {
  air: Occasion["air"];
  children: (air: Air | null) => ReactNode;
}) {
  return children(use(air));
}

function Heading({ occasion, air }: { occasion: Occasion; air: Air | null }) {
  return (
    <span className="flex min-w-0 items-center gap-2 text-[15px] font-extrabold">
      {occasion.picture && (
        <Image
          src={occasion.picture}
          alt=""
          className="-my-1 h-9 w-auto shrink-0"
        />
      )}
      <span className="truncate">
        For {occasion.name}
        {air && `, ${air.degrees}°`}
      </span>
    </span>
  );
}
