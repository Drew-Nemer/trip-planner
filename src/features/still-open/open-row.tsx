"use client";

import { useState } from "react";
import { setCheckQuiet } from "@/features/itinerary/check-actions";
import { usePlanRun } from "@/features/itinerary/plan-notice";
import { EditRow } from "@/features/plan-panel/parts";
import type { StillOpen } from "./open";
import { OpenMark } from "./open-mark";

/**
 * In the opened plan, where its booking will be: what is still open about it.
 * A tap goes to where it is filled in. "No need" is the end of it, here and
 * everywhere else it is marked.
 */
export function OpenRow({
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
    <EditRow
      picture={<OpenMark words={words} className="size-[25px]" />}
      title={words}
      detail={
        <>
          {detail ? `${detail}. ` : ""}
          <span className="text-[#302c7c] underline underline-offset-2">
            {about === "time" ? "Add it" : "Add the booking"}
          </span>
        </>
      }
      aside={
        <button
          type="button"
          disabled={busy}
          aria-label={about === "time" ? "No time needed" : "No booking needed"}
          className="press -mr-2 ml-2 h-11 shrink-0 cursor-pointer rounded-[14px] px-2 text-[14.5px] font-bold text-muted-foreground hover:text-foreground disabled:opacity-60"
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
      }
      onOpen={onOpen}
    />
  );
}
