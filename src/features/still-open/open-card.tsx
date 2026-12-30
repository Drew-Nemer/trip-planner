"use client";

import { useState } from "react";
import { setCheckQuiet } from "@/features/itinerary/check-actions";
import { usePlanRun } from "@/features/itinerary/plan-notice";
import type { StillOpen } from "./open";
import { OpenMark } from "./open-mark";

/**
 * In the opened plan, where its ticket will be: what is still open about it.
 * A tap goes to where it is filled in. "No need" is the end of it, here and
 * everywhere else it is marked.
 */
export function OpenCard({
  open,
  spaceKey,
  tripId,
  onOpen,
}: {
  open: StillOpen;
  spaceKey: string;
  tripId: string;
  onOpen: () => void;
}) {
  const run = usePlanRun();
  // Until the page is drawn again, a second tap would say it twice.
  const [busy, setBusy] = useState(false);
  const { about, words, detail, key } = open;
  const say = (isFine: boolean) => setCheckQuiet(spaceKey, tripId, key, isFine);
  return (
    <div className="mt-4 flex min-h-16 items-stretch rounded-2xl border-2 border-dashed border-[#c9a66b] bg-[#fff8ea]">
      <button
        type="button"
        className="press flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-l-2xl py-2 pr-2 pl-3 text-left"
        onClick={onOpen}
      >
        <span aria-hidden className="grid size-11 shrink-0 place-items-center">
          <OpenMark words={words} className="size-9" />
        </span>
        <span className="min-w-0 flex-1">
          <b className="block text-base leading-5 font-extrabold">{words}</b>
          <span className="block text-[13.5px] leading-[18px] font-semibold text-pretty text-[#57534a]">
            {detail ? `${detail}. ` : ""}
            <span className="text-[#302c7c] underline underline-offset-2">
              {about === "time" ? "Add it" : "Add the booking"}
            </span>
          </span>
        </span>
      </button>
      <button
        type="button"
        disabled={busy}
        aria-label={about === "time" ? "No time needed" : "No booking needed"}
        className="press shrink-0 cursor-pointer rounded-r-2xl border-l-2 border-dashed border-[#c9a66b] px-3.5 text-[14.5px] font-extrabold text-[#57534a] hover:text-foreground disabled:opacity-60"
        onClick={() => {
          setBusy(true);
          run(
            about === "time" ? "Fine without" : "No booking needed",
            async () => {
              try {
                return await say(true);
              } finally {
                setBusy(false);
              }
            },
            () => say(false),
          );
        }}
      >
        No need
      </button>
    </div>
  );
}
