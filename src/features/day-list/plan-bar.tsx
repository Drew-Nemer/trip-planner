import type { ToPack } from "@/features/board/stops";
import { PlanImage } from "@/features/photos/own-photos";
import { OpenPlan } from "@/features/plan-panel/panel-host";
import { planObject } from "@/features/plan-panel/track";
import { MarkIfOpen } from "@/features/still-open/still-open-plans";
import { Goers } from "@/features/who-goes/faces";
import type { Activity, Person } from "@/lib/database.types";
import { detailOf } from "./detail";
import {
  HALF_STANDING_ROOM,
  MOST_STANDING,
  SHEET_DASHED,
  SKY_OVER,
  SKY_SOFT,
  SKY_TO_GET,
  SKY_WRONG,
  STANDING_ROOM,
} from "./row-style";
import { Stands } from "./stands";
import { ToPackTag } from "./to-pack-tag";

/** What was still to do is not worth saying once a plan is over. */
const GONE = "group-data-over/row:hidden";

/**
 * One plan: its picture, its name and where it is, and whoever goes to it
 * standing at the end in what they wear. It has no box of its own on the day's
 * sheet; the picture says what kind of plan it is. Tapping any of it opens the plan,
 * whoever stands there as well: they are dressed from inside it.
 */
export function PlanBar({
  plan,
  people,
  worn,
  withLooks,
  spaceKey,
  toPack = [],
  problem,
  half,
}: {
  plan: Activity;
  /** Everyone on the trip. */
  people: Person[];
  /** Ids of the outfits worn for it that have clothes in them. */
  worn: string[];
  /** False while looks are hidden. */
  withLooks: boolean;
  spaceKey: string;
  /** The pieces of those outfits that are not packed yet. */
  toPack?: ToPack[];
  /** What is wrong with its time, said in a few words. */
  problem?: string | null;
  /** Set when it shares its row with somebody else's plan. */
  half?: {
    /** The two don't start together, so each says when it does. */
    withStart: boolean;
    /** Whose it is, when its name doesn't say so. */
    who: string | null;
  };
}) {
  const maybe = plan.status === "idea";
  const skipped = plan.status === "skipped";
  const dressed = withLooks && worn.length > 0;
  const booked = plan.status === "booked";
  const toGet = Boolean(plan.entry) && !plan.entry_ready;
  // The larger picture reaches out at its sides, so all names start at one edge.
  const isLarge = Boolean(half) || (dressed && !maybe);
  const { where, when } = detailOf(plan, half?.withStart);
  // Room at the end of the bar for whoever stands there. In half a row on a
  // phone they stand beside the picture, with the words below them both.
  const standing = Math.min(worn.length, MOST_STANDING);
  const room = half
    ? `h-full max-md:flex-col max-md:items-start max-md:gap-1 max-md:pr-2 ${
        dressed ? HALF_STANDING_ROOM[standing] : "md:pr-3"
      }`
    : dressed
      ? STANDING_ROOM[standing]
      : "pr-3";

  return (
    <div className="relative h-full">
      <OpenPlan
        id={plan.id}
        className={`press flex cursor-pointer items-center gap-2.5 py-1.5 text-left ${room} ${
          dressed ? "min-h-18" : "min-h-13.5"
        } ${maybe ? `${SHEET_DASHED} w-[calc(100%-0.75rem)] border-[#302c7c]/60` : "w-full rounded-[1.125rem] pl-2.25"}`}
      >
        {/* The guide points at the plan itself: Move is inside it. */}
        <span
          className={`min-w-0 ${half ? "max-md:w-full md:flex-1" : "flex-1"}`}
          data-tour="plan-move"
        >
          {half?.who && (
            <span
              className={`as-typed block truncate text-[0.845rem] leading-[1.125rem] font-bold ${SKY_SOFT}`}
            >
              <span aria-hidden>
                <Goers plan={plan} people={people} className="mr-1.5" />
              </span>
              {half.who}
            </span>
          )}
          {/* "Booked" stands behind the name where it fits, and else in front
              of the words under it. */}
          <span
            className={
              booked ? "flex flex-wrap items-center gap-x-1.5" : "block"
            }
          >
            <span
              className={`as-typed min-w-0 ${half ? "line-clamp-3" : "line-clamp-2"} text-[1.03rem] leading-[1.3125rem] font-extrabold break-words ${skipped ? "text-[#5c5c68]" : SKY_OVER}`}
            >
              {plan.title}
              {skipped && <span className="sr-only">, skipped</span>}
            </span>
            {booked && <Settled>Booked</Settled>}
            <span
              className={`as-typed @container flex min-w-0 text-[0.845rem] leading-[1.125rem] font-semibold ${SKY_SOFT} ${
                half
                  ? "basis-full flex-col"
                  : booked
                    ? "grow basis-[calc(100%-4.5rem)]"
                    : ""
              }`}
              // Without room for the time beside "Booked" it goes below it.
              style={
                booked && when && !half
                  ? { minWidth: `min(100%, ${when.length / 2}em)` }
                  : undefined
              }
            >
              {!half && (
                <Goers plan={plan} people={people} className="mr-1.5" />
              )}
              {/* A place cut to its first letter or two says nothing, so in a
                  short line the time stands alone. */}
              {where && (
                <span
                  className={`min-w-0 truncate ${half || !when ? "" : "mr-1 @max-[10rem]:hidden"}`}
                >
                  {where}
                  {when && <span className={half ? "sr-only" : ""}>,</span>}
                </span>
              )}
              {when && (
                <span
                  className={`shrink-0 ${half ? "text-balance first-letter:uppercase" : "whitespace-pre @max-[10rem]:first-letter:uppercase"}`}
                >
                  {when}
                </span>
              )}
            </span>
          </span>
          {/* A ticket in hand needs nothing more, so only a missing one shows. */}
          {toGet && (
            <span
              className={`as-typed line-clamp-2 text-[0.845rem] leading-[1.125rem] font-bold ${SKY_TO_GET} ${GONE}`}
            >
              {plan.entry} to get
            </span>
          )}
          {problem && (
            <span
              className={`as-typed line-clamp-2 text-[0.845rem] leading-[1.125rem] font-bold ${SKY_WRONG} ${GONE}`}
            >
              {problem}
            </span>
          )}
        </span>
        {/* It stands first and is read last: what is still open about a plan
            comes after its name. */}
        <span
          className={`relative order-first shrink-0 ${isLarge ? (half ? "md:-mx-1" : "-mx-1") : ""}`}
        >
          <PlanImage
            planId={plan.id}
            drawing={planObject(plan)}
            className={`shrink-0 ${isLarge ? "size-12.5" : "size-10.5"} ${skipped ? "opacity-45 grayscale" : ""}`}
          />
          <MarkIfOpen
            planId={plan.id}
            className={`absolute -right-1.75 -bottom-1.25 ${GONE}`}
          />
        </span>
      </OpenPlan>
      {dressed && (
        <OpenPlan
          id={plan.id}
          isExtra
          className={`press absolute right-1.5 bottom-1.5 min-w-11 cursor-pointer ${half ? "max-md:-top-3.5 max-md:right-1.5 max-md:bottom-auto max-md:flex max-md:justify-end" : ""}`}
        >
          <Stands outfits={worn} className={half ? "h-19 md:h-24" : "h-24"} />
        </OpenPlan>
      )}
      {dressed && toPack.length > 0 && (
        <ToPackTag
          spaceKey={spaceKey}
          pieces={toPack}
          className={`pointer-events-none absolute -top-2 rounded-lg bg-[#c22e18] ${GONE} px-1.75 text-xs leading-5 font-extrabold text-white ${worn.length > 1 ? "right-19" : half ? "right-10.5 md:right-13.5" : "right-13.5"}`}
        />
      )}
    </div>
  );
}

/** Teal: this much is settled. */
function Settled({ children }: { children: string }) {
  return (
    <span className="shrink-0 rounded-[0.4375rem] bg-[#0f766e]/13 px-1.75 text-xs leading-4.75 font-extrabold text-[#094d48]">
      {children}
    </span>
  );
}
