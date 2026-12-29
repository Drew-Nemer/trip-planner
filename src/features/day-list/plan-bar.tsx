import { Plus } from "lucide-react";
import { isReturn, wantsOutfit } from "@/features/itinerary/kinds";
import { ToLook } from "@/features/outfits/to-look";
import { PlanImage } from "@/features/photos/own-photos";
import { OpenPlan } from "@/features/plan-panel/panel-host";
import { planObject } from "@/features/plan-panel/track";
import { modeOf, TRAVEL_MODES } from "@/features/travel/modes";
import type { Activity } from "@/lib/database.types";
import {
  MOST_STANDING,
  SKY_BAR,
  SKY_SOFT,
  SKY_WRONG,
  shortClock,
} from "./row-style";
import { Stands } from "./stands";

/** What was still to do is not worth saying once a plan is over. */
const GONE = "group-data-over/row:hidden";

/** The part of an address worth a glance: "Doc Ponds", not its whole street. */
export const placeName = (location: string) => location.split(",")[0].trim();

/** True when the name says the place already: "Ski at Stowe", "Back to the lodge". */
function saysWhere(title: string, place: string): boolean {
  const name = title.toLowerCase();
  const heading = /\bto\s+(?:the\s+)?(\S.*)$/.exec(name)?.[1];
  return (
    name.includes(place.toLowerCase()) ||
    (heading !== undefined && place.toLowerCase().includes(heading))
  );
}

/**
 * What a plan says under its name: where it is and until when, or for a
 * journey when it arrives. A train's place is where it leaves from; a drive's
 * is where it ends.
 */
function detailOf(plan: Activity): string {
  const place = plan.location && placeName(plan.location);
  const goes = plan.category === "travel";
  const mode = goes ? modeOf(plan) : null;
  const leavesFrom = mode !== null && !TRAVEL_MODES[mode].ownPace;
  const named = place && !saysWhere(plan.title, place);
  const until =
    plan.end_time &&
    `${goes ? "arrives" : "until"} ${shortClock(plan.end_time)}`;
  // A maybe has no time beside it, so its start is said here.
  const when =
    plan.status === "idea" && plan.start_time
      ? [shortClock(plan.start_time), until].filter(Boolean).join(" ")
      : until;
  const said = [
    // A way back has its address at the end of it.
    named && !isReturn(plan) && `${leavesFrom ? "from " : ""}${place}`,
    when,
  ]
    .filter(Boolean)
    .join(", ");
  return said && said[0].toUpperCase() + said.slice(1);
}

/**
 * One plan: its picture, its name and where it is, and whoever goes to it
 * standing at the end in what they wear. The bar has no color of its own;
 * the picture says what kind of plan it is. Tapping it opens the plan, and
 * tapping whoever stands there goes straight to dressing them.
 */
export function PlanBar({
  plan,
  worn,
  withLooks,
  toPack = 0,
  problem,
}: {
  plan: Activity;
  /** Ids of the outfits picked for it. */
  worn: string[];
  /** False while looks are hidden. */
  withLooks: boolean;
  /** How many pieces of those outfits are not packed yet. */
  toPack?: number;
  /** What is wrong with its time, said in a few words. */
  problem?: string | null;
}) {
  const maybe = plan.status === "idea";
  const skipped = plan.status === "skipped";
  const dressed = withLooks && worn.length > 0;
  const toDress = withLooks && !dressed && !skipped && wantsOutfit(plan);
  const booked = plan.status === "booked";
  const toGet = Boolean(plan.entry) && !plan.entry_ready;
  const tall = dressed || booked || toGet;
  const detail = detailOf(plan);
  // Room at the end of the bar for whoever stands there.
  const room = dressed
    ? Math.min(worn.length, MOST_STANDING) > 1
      ? "pr-26"
      : "pr-16"
    : toDress
      ? "pr-24 group-data-over/row:pr-3"
      : "pr-3";

  return (
    <div className="relative">
      <OpenPlan
        id={plan.id}
        className={`press flex w-full cursor-pointer items-center gap-2.75 py-1.5 pl-2.25 text-left ${SKY_BAR} ${room} ${
          tall ? "min-h-18" : "min-h-13.5"
        } ${maybe ? "border-[1.5px] border-dashed border-[#302c7c]/60" : ""}`}
      >
        <PlanImage
          planId={plan.id}
          drawing={planObject(plan)}
          className={`shrink-0 ${tall ? "size-12.5" : "size-10.5"} ${skipped ? "opacity-45 grayscale" : ""}`}
        />
        {/* The guide points at the plan itself: Move is inside it. */}
        <span className="min-w-0 flex-1" data-tour="plan-move">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span
              className={`as-typed line-clamp-2 min-w-0 text-[1.03rem] leading-[1.3125rem] font-extrabold break-words ${skipped ? "text-[#5c5c68]" : ""}`}
            >
              {plan.title}
            </span>
            {booked && <Settled>Booked</Settled>}
            {skipped && <span className="sr-only">Skipped</span>}
          </span>
          {detail && (
            <span
              className={`as-typed block text-[0.845rem] leading-[1.125rem] font-semibold break-words ${SKY_SOFT}`}
            >
              {detail}
            </span>
          )}
          {/* A ticket in hand needs nothing more, so only a missing one shows. */}
          {toGet && (
            <span
              className={`as-typed mt-0.5 block text-[0.845rem] leading-[1.125rem] font-bold break-words ${SKY_WRONG} ${GONE}`}
            >
              {plan.entry} to get
            </span>
          )}
          {problem && (
            <span
              className={`as-typed mt-0.5 block text-[0.845rem] leading-[1.125rem] font-bold ${SKY_WRONG} ${GONE}`}
            >
              {problem}
            </span>
          )}
        </span>
      </OpenPlan>
      {dressed && (
        <ToLook
          plan={plan}
          worn={worn}
          label={`Change the look for ${plan.title}`}
          className="press absolute right-2.5 bottom-1.5 min-w-11 cursor-pointer"
        >
          <Stands outfits={worn} />
        </ToLook>
      )}
      {toDress && (
        <ToLook
          plan={plan}
          worn={worn}
          label={`Choose a look for ${plan.title}`}
          className={`press absolute top-1/2 right-2.5 flex min-h-11 -translate-y-1/2 cursor-pointer items-center ${GONE}`}
        >
          <span className="flex h-9.5 items-center gap-1 rounded-[0.8125rem] border-[1.5px] border-dashed border-[#302c7c] bg-white/70 pr-3 pl-2 text-sm font-extrabold text-[#111114]">
            <Plus className="size-4" strokeWidth={2.4} aria-hidden />
            Look
          </span>
        </ToLook>
      )}
      {dressed && toPack > 0 && (
        <span
          className={`pointer-events-none absolute -top-2 rounded-lg bg-[#c22e18] ${GONE} px-1.75 text-xs leading-5 font-extrabold text-white ${worn.length > 1 ? "right-26" : "right-15"}`}
        >
          {toPack} to pack
        </span>
      )}
    </div>
  );
}

/** Teal: this much is settled. */
function Settled({ children }: { children: string }) {
  return (
    <span className="rounded-[0.4375rem] bg-[#0f766e]/13 px-1.75 text-xs leading-5 font-extrabold text-[#094d48]">
      {children}
    </span>
  );
}
