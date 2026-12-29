"use client";

import { Plus } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { deleteActivity } from "@/features/itinerary/actions";
import { stayWord } from "@/features/itinerary/days";
import { directionsLink } from "@/features/itinerary/maps";
import { usePlanRun } from "@/features/itinerary/plan-notice";
import { placeToSleep } from "@/features/pictures/place-to-sleep";
import { addWayBack } from "@/features/travel/actions";
import { TRAVEL_MODES } from "@/features/travel/modes";
import { formatDrive } from "@/features/travel/timing";
import { wayBackTitle } from "@/features/travel/way-back-title";
import type { Activity } from "@/lib/database.types";
import type { PlanBack } from "./types";

/**
 * How far it is back to where they are staying. A tap opens the way in Maps.
 * With more to come that day, the way back can be put in between: nobody
 * writes a plan for it.
 */
export function WayBackLine({
  plan,
  back,
  spaceKey,
  isToday,
}: {
  plan: Pick<Activity, "id" | "category">;
  back: PlanBack;
  spaceKey: string;
  /** On the day itself they set off from wherever they are. */
  isToday: boolean;
}) {
  const run = usePlanRun();
  const [busy, setBusy] = useState(false);
  const { to, mode, minutes, guess, directions } = back.way;
  const home = to.kind === "home";
  const words = wayBackTitle(plan, to);
  const time =
    minutes === null
      ? null
      : `${guess ? "about " : ""}${formatDrive(minutes)} ${TRAVEL_MODES[mode].by}`;
  const add = () => {
    let added: string | null = null;
    setBusy(true);
    run(
      `Added “${words}”`,
      async () => {
        try {
          added = await addWayBack(spaceKey, plan.id);
        } finally {
          setBusy(false);
        }
        return added !== null;
      },
      async () => {
        if (added) await deleteActivity(spaceKey, added);
      },
    );
  };
  return (
    <div className="mt-1.5 flex items-center gap-2.5">
      <a
        href={
          isToday && to.findOnMap
            ? directionsLink(null, to.findOnMap, mode)
            : directions
        }
        target="_blank"
        rel="noreferrer"
        className="press flex min-h-11 min-w-0 flex-1 items-center gap-2.5"
      >
        <Image
          src={placeToSleep({ title: to.name })}
          alt=""
          unoptimized
          className="-ml-0.5 size-[25px] shrink-0 object-contain"
        />
        <span className="min-w-0 text-[15px] leading-[20px] font-semibold">
          <span className="as-typed line-clamp-2">{words}</span>
          <span className="block text-[13px] leading-[17px] font-bold text-[#302c7c]">
            Directions{time && `, ${time}`}
          </span>
        </span>
      </a>
      {!back.ends && (
        <button
          type="button"
          disabled={busy}
          aria-label={`Add to day: the way ${home ? "home" : `to ${stayWord(to.name) ?? to.name}`}`}
          className="press flex min-h-11 shrink-0 cursor-pointer items-center disabled:opacity-60"
          onClick={add}
        >
          <span className="flex h-9 items-center gap-1 rounded-[0.75rem] border-[1.5px] border-dashed border-[#302c7c]/55 px-3 text-sm font-bold text-[#302c7c]">
            <Plus className="size-4" strokeWidth={2.6} aria-hidden />
            Add to day
          </span>
        </button>
      )}
    </div>
  );
}
