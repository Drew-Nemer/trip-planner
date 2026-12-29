"use client";

import { useNow } from "@/components/use-now";
import { isTimeToPackHome } from "../leg";
import { LegButton, usePacking } from "../selection";

/** One tap for all of it: beside the count, or under it on a computer. */
export const BESIDE_COUNT =
  "-my-3 min-h-11 shrink-0 cursor-pointer rounded-full px-1 text-sm font-bold underline underline-offset-4 hover:bg-foreground/5 lg:my-0 lg:-mb-3 lg:justify-self-end";

/** Whether the ticks for the way there are done with, on the last days. */
export function useTimeToPackHome(): boolean {
  const { leg, starts, ends } = usePacking();
  const now = useNow();
  return (
    leg === "out" &&
    now !== null &&
    isTimeToPackHome({ starts, ends }, now.today)
  );
}

/** The way to the list for going home, there when it is time for it. */
export function PackHome() {
  return (
    useTimeToPackHome() && (
      <LegButton to="home" className={BESIDE_COUNT}>
        Pack to go home
      </LegButton>
    )
  );
}
