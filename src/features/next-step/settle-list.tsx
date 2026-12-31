"use client";

import { ChevronRight, Plus } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import type { ReactNode } from "react";
import { PlanImage } from "@/features/photos/own-photos";
import { OBJECTS } from "@/features/pictures/set";
import { planObject } from "@/features/plan-panel/track";
import type { OpenPoint } from "./open-points";

/** Something that isn't there at all, or a plan that isn't settled. */
export type ToSettle = Exclude<OpenPoint, { is: "pack" }>;

/** What stands for the thing that isn't there yet. */
const PICTURES = {
  there: OBJECTS.train,
  between: OBJECTS.train,
  home: OBJECTS.train,
  stay: OBJECTS.stay,
  do: OBJECTS.outing,
};

/**
 * What is still to settle, one row each: what is missing first, with a button
 * that adds it, then the plans that are open, which a tap opens.
 */
export function SettleList({
  points,
  className,
  onAdd,
  onOpen,
}: {
  points: ToSettle[];
  className?: string;
  onAdd: (missing: Extract<ToSettle, { is: "missing" }>) => void;
  onOpen: (planId: string) => void;
}) {
  return (
    <ul className={className}>
      {points.map((point) => (
        <li key={point.id}>
          {point.is === "missing" ? (
            <Row
              point={point}
              picture={<NotThereYet picture={PICTURES[point.kind]} />}
              end={
                <span className="flex h-9 items-center gap-1 rounded-xl bg-foreground pr-3 pl-2 text-[0.9375rem] font-bold text-background">
                  <Plus className="size-4.5" strokeWidth={2.6} aria-hidden />
                  Add
                </span>
              }
              onPick={() => onAdd(point)}
            />
          ) : (
            <Row
              point={point}
              picture={
                <PlanImage
                  planId={point.plan.id}
                  drawing={planObject(point.plan)}
                  className="size-11"
                />
              }
              end={
                <ChevronRight
                  className="size-4.5 shrink-0"
                  strokeWidth={2.4}
                  aria-hidden
                />
              }
              onPick={() => onOpen(point.plan.id)}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

const NotThereYet = ({ picture }: { picture: StaticImageData }) => (
  <span className="grid size-11 place-items-center rounded-xl border-[1.5px] border-dashed border-foreground/60">
    <Image
      src={picture}
      alt=""
      unoptimized
      className="size-9 object-contain opacity-75"
    />
  </span>
);

function Row({
  point: { is, title, about },
  picture,
  end,
  onPick,
}: {
  point: ToSettle;
  picture: ReactNode;
  end: ReactNode;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPick}
      className="press grid min-h-15 w-full cursor-pointer grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-2.5 rounded-xl px-1.5 py-1 text-left hover:bg-accent"
    >
      {picture}
      <span className="min-w-0">
        <span
          className={`as-typed block text-[1.0625rem] leading-5.25 font-extrabold break-words ${is === "missing" ? "text-[#a3190f]" : ""}`}
        >
          {title}
        </span>
        {about && (
          <span className="as-typed block text-[0.9375rem] leading-5 font-medium text-muted-foreground">
            {about}
          </span>
        )}
      </span>
      {end}
    </button>
  );
}
