"use client";

import { useSearchParams } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { TitleBarLoading } from "@/features/navigation/title-bar-loading";
import { OutlineMark } from "@/features/support/underway";
import carousel from "../carousel/carousel.module.css";
import { EmptyRoom } from "../room/scenery";
import { Bay, Bays } from "./bay";
import { fitOf } from "./fit";

const EmptyShelves = () => (
  <>
    <TitleBarLoading />
    <div className="px-1.5 pt-[calc(var(--frame-top)+0.75rem)] md:px-5 md:pt-[calc(var(--frame-top)+1.25rem)]">
      <Bays count={3} fit={fitOf([])}>
        {["first", "second", "third"].map((key) => (
          <Bay key={key} name="" object={null}>
            {null}
          </Bay>
        ))}
      </Bays>
    </div>
  </>
);

/** The sky and the ground, before the place is known. */
const EmptyCarousel = () => (
  <>
    <TitleBarLoading />
    <div className={carousel.stage} aria-busy />
  </>
);

/**
 * Outfits before anything is read: the empty stage where a look opens by
 * itself, on a computer, and empty shelves elsewhere.
 */
export const EmptyOutfits = () => (
  <>
    <div className="min-[80rem]:hidden">
      <EmptyShelves />
    </div>
    <div className="max-[80rem]:hidden">
      <EmptyRoom />
    </div>
  </>
);

const EmptyStage = () => (
  <>
    <OutlineMark />
    <EmptyRoom />
  </>
);

/**
 * Holds the place of the shelves or the stage while they are read. Going from
 * one to the other shows the empty one at once, so a tap on a look answers
 * right away. Going from look to look keeps her where she stands.
 */
export function Arriving({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<EmptyOutfits />}>
      <At>{children}</At>
    </Suspense>
  );
}

function At({ children }: { children: ReactNode }) {
  const search = useSearchParams();
  const at = search.has("look")
    ? "stage"
    : search.get("view") === "carousel"
      ? "carousel"
      : search.has("day") || search.has("days")
        ? "shelves"
        : "start";
  const empty = {
    stage: <EmptyStage />,
    carousel: <EmptyCarousel />,
    shelves: <EmptyShelves />,
    start: <EmptyOutfits />,
  };
  return (
    <Suspense key={at} fallback={empty[at]}>
      {children}
    </Suspense>
  );
}
