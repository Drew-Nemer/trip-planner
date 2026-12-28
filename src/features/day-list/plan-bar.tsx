import { Check, Plus } from "lucide-react";
import Image from "next/image";
import { wantsOutfit } from "@/features/itinerary/kinds";
import { OpenPlan } from "@/features/plan-panel/panel-host";
import { planObject } from "@/features/plan-panel/track";
import type { Activity } from "@/lib/database.types";
import { Journey } from "./journey";
import { SKY_BAR, SKY_SOFT, SKY_WRONG, shortClock } from "./row-style";
import { MOST_STANDING, Stands } from "./stands";

/** The part of an address worth a glance: "Doc Ponds", not its whole street. */
export const placeName = (location: string) => location.split(",")[0].trim();

/** What a plan says under its name: where it is and until when. */
function detailOf(plan: Activity): string {
  const place = plan.location && placeName(plan.location);
  const named =
    place && !plan.title.toLowerCase().includes(place.toLowerCase());
  return [named && place, plan.end_time && `until ${shortClock(plan.end_time)}`]
    .filter(Boolean)
    .join(", ")
    .replace(/^until/, "Until");
}

/**
 * One plan: its picture, its name and where it is, and whoever goes to it
 * standing at the end in what they wear. The bar has no color of its own;
 * the picture says what kind of plan it is. Tapping it opens the plan, and
 * tapping a look goes straight to the looks.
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
  const missing = withLooks && !dressed && wantsOutfit(plan) && !skipped;
  const asJourney =
    plan.category === "travel" && plan.start_time && plan.end_time;
  const booked = plan.status === "booked";
  const tall = dressed || booked || Boolean(plan.entry);
  const detail = asJourney ? "" : detailOf(plan);
  // Room at the end of the bar for whoever stands there.
  const room = dressed
    ? Math.min(worn.length, MOST_STANDING) > 1
      ? "pr-26"
      : "pr-16"
    : missing
      ? "pr-22"
      : "pr-3";

  return (
    <div className={`relative ${skipped ? "opacity-70" : ""}`}>
      <OpenPlan
        id={plan.id}
        className={`press flex w-full cursor-pointer items-center gap-2.75 py-1.5 pl-2.25 text-left ${SKY_BAR} ${room} ${
          tall ? "min-h-18" : "min-h-13.5"
        } ${maybe ? "border-[1.5px] border-dashed border-[#302c7c]/60" : ""}`}
      >
        <Image
          src={planObject(plan)}
          alt=""
          unoptimized
          className={`shrink-0 object-contain ${tall ? "size-12.5" : "size-10.5"}`}
        />
        {/* The guide points at the plan itself: Move is inside it. */}
        <span className="min-w-0 flex-1" data-tour="plan-move">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span
              className={`as-typed min-w-0 text-[1.03rem] leading-[1.3125rem] font-extrabold break-words ${skipped ? "line-through" : ""}`}
            >
              {plan.title}
            </span>
            {booked && <Settled>Booked</Settled>}
            {plan.status === "done" && <Settled>Done</Settled>}
          </span>
          {asJourney ? (
            <Journey plan={plan} />
          ) : (
            detail && (
              <span
                className={`as-typed block text-[0.845rem] leading-[1.125rem] font-semibold break-words ${SKY_SOFT}`}
              >
                {detail}
              </span>
            )
          )}
          {plan.entry && <Entry entry={plan.entry} ready={plan.entry_ready} />}
          {problem && (
            <span
              className={`as-typed mt-0.5 block text-[0.845rem] leading-[1.125rem] font-bold ${SKY_WRONG}`}
            >
              {problem}
            </span>
          )}
        </span>
      </OpenPlan>
      {dressed && (
        <OpenPlan
          id={plan.id}
          view="outfits"
          label={`Change the look for ${plan.title}`}
          className="press absolute right-2.5 bottom-1.5 min-w-11 cursor-pointer"
        >
          <Stands outfits={worn} />
        </OpenPlan>
      )}
      {missing && (
        <OpenPlan
          id={plan.id}
          view="outfits"
          label={`Choose a look for ${plan.title}`}
          className="press absolute top-1/2 right-2.5 flex min-h-11 -translate-y-1/2 cursor-pointer items-center active:-translate-y-1/2"
        >
          <span className="flex h-8 items-center gap-0.5 rounded-[0.625rem] border-[1.5px] border-dashed border-[#302c7c]/55 px-2 text-[0.8125rem] font-bold text-[#302c7c]">
            <Plus className="size-3.5" strokeWidth={2.6} aria-hidden />
            Look
          </span>
        </OpenPlan>
      )}
      {dressed && toPack > 0 && (
        <span
          className={`pointer-events-none absolute -top-2 rounded-lg bg-[#c22e18] px-1.75 text-xs leading-5 font-extrabold text-white ${worn.length > 1 ? "right-26" : "right-15"}`}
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

/** The ticket or pass to get in: in hand, or still to get. */
function Entry({ entry, ready }: { entry: string; ready: boolean }) {
  return (
    <span
      className={`as-typed mt-0.5 flex items-start gap-1 text-[0.845rem] leading-[1.125rem] font-bold ${ready ? "text-[#094d48]" : SKY_WRONG}`}
    >
      {ready && (
        <Check
          className="mt-0.5 size-3.5 shrink-0"
          strokeWidth={3}
          aria-hidden
        />
      )}
      <span className="min-w-0 break-words">
        {entry} {ready ? "in hand" : "to get"}
      </span>
    </span>
  );
}
