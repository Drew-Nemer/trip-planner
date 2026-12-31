"use client";

import { TriangleAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "@/components/kit/toast-store";
import {
  setCheckQuiet,
  setPlanTimes,
  undoPlanTimes,
} from "@/features/itinerary/check-actions";
import { usePlanRun } from "@/features/itinerary/plan-notice";
import { useOpenPlan } from "./panel-host";
import { labelFor, type PlanProblem, partFor } from "./problems";
import type { PanelView, TripFacts } from "./types";

const BUTTON =
  "press min-h-11 cursor-pointer rounded-[13px] py-2 text-[15px] leading-5 font-extrabold disabled:opacity-60";

/**
 * What doesn't work about the opened plan, with the one change that settles
 * it. The change is made at once and can be undone; "It's fine" is the end
 * of it, here and everywhere else it is said.
 */
export function ProblemLine({
  planId,
  problem,
  trip,
  onView,
}: {
  planId: string;
  problem: PlanProblem;
  trip: Pick<TripFacts, "spaceKey" | "tripId">;
  onView: (view: PanelView) => void;
}) {
  const run = usePlanRun();
  const openPlan = useOpenPlan();
  // Until the page is drawn again, a second tap would ask for it twice.
  const [busy, setBusy] = useState(false);
  const { spaceKey, tripId } = trip;
  const { words, text, key, fix } = problem;
  const label = labelFor(problem, planId);

  const act = (
    said: string,
    action: () => Promise<unknown>,
    undo: () => Promise<unknown>,
  ) => {
    setBusy(true);
    run(
      said,
      async () => {
        try {
          return await action();
        } finally {
          setBusy(false);
        }
      },
      undo,
    );
  };
  const settle = () => {
    if (fix?.do === "times") {
      const { planId, from, to, done } = fix;
      act(
        done,
        async () => {
          const moved = await setPlanTimes(spaceKey, planId, from, to);
          if (!moved) {
            toast("That plan has changed since. Here is how it is now.");
          }
          return moved;
        },
        () => undoPlanTimes(spaceKey, planId, from, to),
      );
    } else if (fix?.do === "open" && fix.planId !== planId) {
      openPlan(fix.planId, partFor(problem));
    } else {
      onView(partFor(problem));
    }
  };

  return (
    <div className="mt-2">
      <div className="flex items-center gap-2">
        <TriangleAlert
          className="size-[19px] shrink-0 text-[#a3190f]"
          strokeWidth={2.3}
          aria-hidden
        />
        <p className="as-typed min-w-0 flex-1 text-[15px] leading-5 font-bold text-pretty text-[#a3190f]">
          {words}
        </p>
        <button
          type="button"
          disabled={busy}
          aria-label={`It’s fine: ${text}`}
          className={`${BUTTON} -mr-2 shrink-0 px-2 text-[#302c7c] hover:bg-[#302c7c]/8`}
          onClick={() =>
            act(
              "Fine as it is",
              () => setCheckQuiet(spaceKey, tripId, key, true),
              () => setCheckQuiet(spaceKey, tripId, key, false),
            )
          }
        >
          It’s fine
        </button>
      </div>
      <button
        type="button"
        disabled={busy}
        aria-label={`${label}: ${text}`}
        className={`${BUTTON} as-typed mt-1 bg-[#302c7c] px-3.5 text-white`}
        onClick={settle}
      >
        {label}
      </button>
    </div>
  );
}
