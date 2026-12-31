"use client";

import { useState, useTransition } from "react";
import { toast } from "@/components/kit/toast";
import { saved } from "@/components/save-failed";
import { bringBackPlan } from "@/features/itinerary/actions";
import type { DeletedLine } from "@/features/itinerary/deleted-plans";
import { shownPart } from "@/features/navigation/shown-part";
import { formatTime } from "@/lib/dates";
import { ROW_COLUMNS } from "./row-style";

/** More than this at once would be longer than some days. */
const MOST = 2;
/** The page is drawn again with the plan in it by then, or not at all. */
const WAIT_MS = 2000;

/** Brings the plan into view once the page has it again. */
function show(id: string) {
  const until = performance.now() + WAIT_MS;
  const look = () => {
    const row = shownPart(`plan-${id}`);
    if (row) {
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      row.scrollIntoView({
        block: "center",
        behavior: still ? "instant" : "smooth",
      });
    } else if (performance.now() < until) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}

/**
 * What was deleted from this day in the last month, small under its last
 * plan, each with a way back. Undo in the notice is quicker, but it leaves
 * with the next tap.
 */
export function DeletedPlans({
  spaceKey,
  plans,
}: {
  spaceKey: string;
  /** The latest first. */
  plans: DeletedLine[];
}) {
  const [, startTransition] = useTransition();
  const [showsAll, setShowsAll] = useState(false);
  const [coming, setComing] = useState<string | null>(null);
  if (plans.length === 0) return null;
  const more = showsAll ? 0 : Math.max(0, plans.length - MOST);

  const bringBack = ({ id, title }: DeletedLine) => {
    setComing(id);
    startTransition(async () => {
      const isBack = await saved(() => bringBackPlan(spaceKey, id));
      setComing(null);
      if (!isBack) return;
      toast(`${title} is back`);
      show(id);
    });
  };

  return (
    <div data-deleted className={`${ROW_COLUMNS} pt-2 pb-5 text-white`}>
      <div className="col-start-2 border-t border-white/35 pt-2.5 pl-2.5">
        <h3 className="text-[0.8125rem] leading-4 font-semibold">Deleted</h3>
        <ul>
          {plans.slice(0, plans.length - more).map((plan) => {
            const when = plan.start_time
              ? formatTime(plan.start_time)
              : plan.part;
            return (
              <li key={plan.id} className="flex items-center gap-3 pt-1.5">
                <p className="as-typed min-w-0 flex-1 text-base leading-5 font-semibold">
                  <span className="line-clamp-2 break-words">{plan.title}</span>
                  {when && (
                    <span className="block text-sm leading-[1.125rem] font-medium">
                      {when}
                    </span>
                  )}
                </p>
                <button
                  type="button"
                  aria-label={`Bring back ${plan.title}`}
                  disabled={coming !== null}
                  onClick={() => bringBack(plan)}
                  className="press min-h-11 shrink-0 cursor-pointer rounded-full bg-white/92 px-4 text-sm font-bold text-[#111114] disabled:cursor-default disabled:opacity-70"
                >
                  {coming === plan.id ? "Bringing back…" : "Bring back"}
                </button>
              </li>
            );
          })}
        </ul>
        {more > 0 && (
          <button
            type="button"
            onClick={() => setShowsAll(true)}
            className="press mt-1 min-h-11 cursor-pointer text-sm font-bold underline decoration-white/50 underline-offset-4"
          >
            {more} more deleted
          </button>
        )}
      </div>
    </div>
  );
}
