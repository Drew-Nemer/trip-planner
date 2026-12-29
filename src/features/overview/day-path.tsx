"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Hanger } from "@/components/icons";
import { Sheet } from "@/components/sheet";
import { useStartAdding } from "@/features/add-plan/adding";
import { ACTIVITY_CATEGORIES } from "@/features/itinerary/categories";
import { formatDrive } from "@/features/travel/timing";
import { formatShortDay, formatTime } from "@/lib/dates";
import {
  ROAD_HEIGHT,
  roadPath,
  STOP_WIDTH,
  type StopTone,
  stopPoint,
} from "./path";
import { PlanLinks } from "./plan-links";
import type { PlanView } from "./plan-view";

/** The room a stop's button takes: the largest stop and its ring. */
const SLOT = 64;

const STANDING: Record<StopTone, string> = {
  past: "earlier",
  now: "on now",
  next: "next",
  later: "",
  maybe: "a maybe",
};

const pieces = (count: number) =>
  `${count} ${count === 1 ? "piece" : "pieces"}`;

/** How the plan's outfits stand against the suitcase, in words. */
function lookLine(plan: PlanView): string | null {
  if (plan.outfits.length === 0) return null;
  if (plan.toPack > 0) return `${pieces(plan.toPack)} of the outfit to pack`;
  return plan.pieces > 0 ? "Outfit packed" : "Outfit chosen";
}

/** The colour of a stop says what kind of plan it is. */
function stopColour(plan: PlanView): string {
  if (plan.category === "lodging") return "bg-stop-stay";
  if (plan.category === "food") return "bg-stop-food";
  const evening = plan.start_time !== null && plan.start_time >= "18:00";
  return evening ? "bg-stop-evening" : "bg-stop-activity";
}

/** The theme's classes for one stop: its kind, how it stands, and its outfit. */
function stopClasses(plan: PlanView, tone: StopTone): string {
  if (tone === "maybe") return "stop stop-maybe";
  return [
    "stop",
    tone === "now" ? "bg-brand" : stopColour(plan),
    (tone === "now" || tone === "next") && "stop-on",
    tone === "past" && "opacity-50",
    plan.toPack > 0 && "stop-todo",
    plan.pieces > 0 && plan.toPack === 0 && "stop-ready",
  ]
    .filter(Boolean)
    .join(" ");
}

/** An empty day still shows its road, with these spaces waiting on it. */
const OPEN_DAY = ["Morning", "Afternoon", "Evening"];

/**
 * One day as a path: its plans as stops along a winding road, in the order
 * they happen. A stop opens the plan in a panel. Each stop shows whether it
 * has an outfit and whether that outfit is packed, so a day can be checked
 * against the suitcase at a glance. The road ends in a space to fill, and an
 * empty day is all spaces: tapping one opens the panel that adds a plan.
 */
export function DayPath({
  day,
  plans,
  tones,
  today,
  planHref,
  withSpaces,
}: {
  day: string;
  /** The day's plans in the order they happen, maybes included. */
  plans: PlanView[];
  tones: Map<string, StopTone>;
  /** Whether the day is today, when directions start from here. */
  today: boolean;
  planHref: string;
  /** Free places on the road, which open the add panel. */
  withSpaces: boolean;
}) {
  const startAdding = useStartAdding();
  const spaces = !withSpaces ? [] : plans.length === 0 ? OPEN_DAY : ["Add"];
  const columns = plans.length + spaces.length;
  const road = roadPath(columns);
  // A long day scrolls sideways, and opens on what is on now or next.
  const scroller = useRef<HTMLDivElement>(null);
  const tone = (plan: PlanView) => tones.get(plan.id);
  const on = plans.findIndex((plan) => tone(plan) === "now");
  const focus = on >= 0 ? on : plans.findIndex((p) => tone(p) === "next");
  useEffect(() => {
    const box = scroller.current;
    const stop = box?.querySelectorAll("li")[focus];
    if (!box || !stop) return;
    box.scrollLeft =
      stop.offsetLeft + stop.offsetWidth / 2 - box.clientWidth / 2;
  }, [focus]);
  // A fade on the right says there are more stops that way.
  const [more, setMore] = useState(false);
  const measure = () => {
    const box = scroller.current;
    if (box) setMore(box.scrollWidth - box.clientWidth - box.scrollLeft > 8);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: measured again when the number of stops changes
  useEffect(measure, [columns]);

  return (
    <div
      ref={scroller}
      onScroll={measure}
      className={`-mx-5 overflow-x-auto overscroll-x-contain [scrollbar-width:none] lg:mx-0 ${more ? "[mask-image:linear-gradient(to_right,black_calc(100%-3rem),transparent)]" : ""}`}
    >
      <div
        className="relative w-full"
        style={{ minWidth: STOP_WIDTH * columns }}
      >
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${STOP_WIDTH * columns} ${ROAD_HEIGHT}`}
          preserveAspectRatio="none"
          fill="none"
          strokeLinecap="round"
          className="pointer-events-none absolute inset-x-0 top-0 w-full [mask-image:linear-gradient(to_right,transparent,black_1.75rem,black_calc(100%-1.75rem),transparent)]"
          style={{ height: ROAD_HEIGHT }}
        >
          <path
            d={road}
            className="stroke-path-edge"
            strokeWidth={30}
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={road}
            className="stroke-path-snow"
            strokeWidth={26}
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={road}
            className="stroke-path-dash"
            strokeWidth={1.5}
            strokeDasharray="2 6"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <ol
          aria-label={`Stops on ${formatShortDay(day)}`}
          className="relative grid"
          style={{
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          }}
        >
          {plans.map((plan, index) => {
            const tone = tones.get(plan.id) ?? "later";
            // A plan with an outfit shows it; the colour still says the kind.
            const Icon =
              plan.outfits.length > 0
                ? Hanger
                : ACTIVITY_CATEGORIES[plan.category].icon;
            const time = plan.start_time ? formatTime(plan.start_time) : null;
            const look = lookLine(plan);
            return (
              <li
                key={plan.id}
                className="flex min-w-0 flex-col items-center pb-1"
                style={{ paddingTop: stopPoint(index).y - SLOT / 2 }}
              >
                <Sheet
                  title={plan.title}
                  triggerLabel={[
                    plan.title,
                    time ?? "any time",
                    STANDING[tone],
                    look,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  triggerClassName="press grid size-16 shrink-0 cursor-pointer place-items-center rounded-full"
                  trigger={
                    <span className={stopClasses(plan, tone)}>
                      <Icon className="size-5" aria-hidden />
                    </span>
                  }
                >
                  <div className="space-y-3">
                    <p className="text-muted-foreground">
                      {formatShortDay(plan.day)}
                      {time && `, ${time}`}
                      {plan.end_time && ` to ${formatTime(plan.end_time)}`}
                      {tone === "maybe" && " · Maybe"}
                    </p>
                    {plan.drive && (
                      <p className="text-sm text-muted-foreground">
                        {formatDrive(plan.drive.minutes)} from {plan.drive.from}
                        {plan.drive.leaveBy &&
                          ` · leave by ${formatTime(plan.drive.leaveBy)}`}
                      </p>
                    )}
                    <PlanLinks plan={plan} directions={today} />
                    {look && <p className="text-sm">{look}</p>}
                    <Link
                      href={planHref}
                      className="inline-block text-sm font-medium underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
                    >
                      Open the plan
                    </Link>
                  </div>
                </Sheet>
                <p
                  className={`w-full px-1 text-center text-xs leading-tight font-medium ${tone === "now" || tone === "next" ? "" : "text-muted-foreground"}`}
                >
                  <span className="label-tiny block tabular-nums">
                    {time ?? "Any time"}
                  </span>
                  <span className="line-clamp-3">
                    {plan.title}
                    {tone === "maybe" && "?"}
                  </span>
                </p>
              </li>
            );
          })}
          {spaces.map((label, index) => (
            <li
              key={label}
              data-space
              className="flex min-w-0 flex-col items-center pb-1"
              style={{
                paddingTop: stopPoint(plans.length + index).y - SLOT / 2,
              }}
            >
              <button
                type="button"
                aria-label={`Add a plan for ${formatShortDay(day)}${plans.length === 0 ? `, ${label.toLowerCase()}` : ""}`}
                className="press grid size-16 shrink-0 cursor-pointer place-items-center rounded-full"
                onClick={() => startAdding({ day })}
              >
                <span className="stop stop-maybe text-muted-foreground">
                  <Plus className="size-5" aria-hidden />
                </span>
              </button>
              <p className="label-tiny w-full px-1 text-center text-muted-foreground">
                {label}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
