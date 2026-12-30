"use client";

import type { ReactNode } from "react";
import {
  useCarried,
  useDragPiece,
  useDropTarget,
} from "@/components/kit/motion";
import { cn } from "@/lib/utils";
import { dropId, PLAN } from "./ideas";

/** Free time as a place to drop something. Fills the row it is in. */
export function GapDrop({
  day,
  from,
  until,
}: {
  day: string;
  from: number;
  until: number | null;
}) {
  const { ref, armed, over } = useDropTarget(dropId.gap(day, from, until));
  return (
    <span
      ref={ref}
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-y-1 right-4 left-17.5 rounded-[1.125rem]",
        armed && "border-2 border-dashed border-[#302c7c]/45 bg-white/20",
        over && "border-solid border-[#302c7c] bg-[#302c7c]/10",
      )}
    />
  );
}

/** The two halves of a plan's row: above it and below it in the day. */
export function BesideDrop({
  plan,
  only,
}: {
  plan: string;
  /** What comes before a plan, such as leaving for it, is all above it. */
  only?: "before";
}) {
  const carried = useCarried();
  if (carried?.id === plan) return null;
  return (
    <>
      <Half plan={plan} side="before" whole={only === "before"} />
      {!only && <Half plan={plan} side="after" />}
    </>
  );
}

function Half({
  plan,
  side,
  whole = false,
}: {
  plan: string;
  side: "before" | "after";
  whole?: boolean;
}) {
  const { ref, over } = useDropTarget(dropId.beside(plan, side));
  const top = side === "before";
  return (
    <span
      ref={ref}
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-x-0 z-3",
        whole ? "inset-y-0" : top ? "top-0 h-1/2" : "bottom-0 h-1/2",
      )}
    >
      {over && (
        <span
          className={cn(
            "absolute right-2.5 left-14 h-1.5 rounded-full border border-white bg-[#302c7c]",
            top ? "-top-0.75" : "-bottom-0.75",
          )}
        />
      )}
    </span>
  );
}

/**
 * A plan that can be picked up: dragged with a mouse, or held a moment and
 * then dragged with a finger. A tap still opens it.
 */
export function MovablePlan({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  const { carried, pull } = useDragPiece({
    id,
    type: PLAN,
    lift: "hold",
    face: children,
    // On the day's sheet it has no box; in the hand it needs one.
    faceClass: "rounded-[1.125rem] bg-white",
  });
  return (
    <div {...pull} data-empty={carried ? "" : undefined}>
      {children}
    </div>
  );
}
