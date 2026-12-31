"use client";

import { PlusButton } from "@/features/navigation/add-button";
import { type Start, useStartAdding } from "./adding";

/** What a page's plus adds when nothing else is picked. */
const ADDS_ON = {
  trip: "plan",
  outfits: "look",
  packing: "pack",
  todos: "todo",
} as const;

/**
 * The one plus, for the `add` place at the end of every strip in a trip. It
 * opens the same panel everywhere, on what belongs to the page.
 */
export function AddAnything({
  page,
  isOneDay = false,
  ...on
}: {
  page: keyof typeof ADDS_ON;
  /** The screen is all about its day, so that day is meant. */
  isOneDay?: boolean;
} & Omit<Start, "adds" | "gap" | "isInView">) {
  const start = useStartAdding();
  return (
    <span
      data-tour={
        page === "trip"
          ? "plan-paste"
          : page === "outfits"
            ? "outfits-add"
            : page === "packing"
              ? "packing-add"
              : "todo-add"
      }
      className="inline-flex"
    >
      <PlusButton
        label="Add"
        aria-haspopup="dialog"
        onClick={() =>
          start({
            ...on,
            adds: ADDS_ON[page],
            isInView: !isOneDay,
            ...(page === "trip" && { asksWhat: true }),
          })
        }
      />
    </span>
  );
}
