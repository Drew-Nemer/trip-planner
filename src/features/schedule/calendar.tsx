import { BedDouble, Check, Plus } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Sheet } from "@/components/sheet";
import { saveActivity } from "@/features/itinerary/actions";
import { ActivityForm } from "@/features/itinerary/activity-form";
import { stayName } from "@/features/itinerary/days";
import { planKind, wantsOutfit } from "@/features/itinerary/kinds";
import { slotFor } from "@/features/outfits/garments";
import { OutfitFigure } from "@/features/outfits/outfit-figure";
import type { OutfitView } from "@/features/outfits/queries";
import { figureOf } from "@/features/spaces/avatar";
import type {
  Activity,
  ActivityCategory,
  Outfit,
  Person,
  TravelMode,
} from "@/lib/database.types";
import { formatMonthDay, formatTime, formatWeekday } from "@/lib/dates";
import { routes } from "@/lib/routes";
import {
  covered,
  type DayPlans,
  hourLabel,
  type Placed,
  type PlanBlock,
  type Span,
  sideBySide,
  wearBlocks,
} from "./layout";
import { NowLine, TodayMark } from "./now-line";
import { OutfitPicker } from "./outfit-picker";
import { PlanPanel } from "./plan-panel";

/** One column of the outfit rail: a person, or outfits that are nobody's. */
export type Lane = {
  key: string;
  label: string;
  person: Person | null;
  /** Whether an undressed plan shows an empty slot here. */
  offers: boolean;
  /** Narrows the calendar to this lane, or widens it again. */
  href: string;
};

type Shared = {
  lanes: Lane[];
  outfits: Map<string, OutfitView>;
  /** The outfits worn for each plan, by plan id. */
  wornFor: Map<string, string[]>;
  people: Person[];
  spaceKey: string;
  tripId: string;
  tripMode: TravelMode;
  /** One day fills the width; several days share it. */
  roomy: boolean;
};

const HOUR_REM = { roomy: 5.5, compact: 3.75 };

/**
 * Each family of plan keeps its colour from the Plan page, so travel, meals,
 * time in and outings can be told apart before a word is read: `edge` down
 * the side of a block, `line` for a moment, `ink` for its icon.
 */
const KIND_COLOUR: Record<
  ActivityCategory,
  { edge: string; line: string; ink: string }
> = {
  travel: {
    edge: "border-l-sky-500",
    line: "border-t-sky-500",
    ink: "text-sky-700",
  },
  lodging: {
    edge: "border-l-violet-500",
    line: "border-t-violet-500",
    ink: "text-violet-700",
  },
  food: {
    edge: "border-l-orange-500",
    line: "border-t-orange-500",
    ink: "text-orange-700",
  },
  activity: {
    edge: "border-l-emerald-500",
    line: "border-t-emerald-500",
    ink: "text-emerald-700",
  },
  photo: {
    edge: "border-l-pink-500",
    line: "border-t-pink-500",
    ink: "text-pink-700",
  },
  downtime: {
    edge: "border-l-amber-500",
    line: "border-t-amber-500",
    ink: "text-amber-700",
  },
  other: {
    edge: "border-l-stone-400",
    line: "border-t-stone-400",
    ink: "text-stone-600",
  },
};

function inLane(outfit: Outfit, lane: Lane, people: Person[]): boolean {
  if (lane.person) return outfit.person_id === lane.person.id;
  return !people.some((person) => person.id === outfit.person_id);
}

/** The outfits one lane wears for a plan. */
function laneOutfits(activityId: string, lane: Lane, shared: Shared) {
  return (shared.wornFor.get(activityId) ?? []).flatMap((id) => {
    const outfit = shared.outfits.get(id);
    return outfit && inLane(outfit, lane, shared.people) ? [outfit] : [];
  });
}

/**
 * Whether a lane has something to wear for a plan. An outfit that belongs
 * to nobody in particular dresses everyone.
 */
function dressed(activityId: string, lane: Lane, shared: Shared): boolean {
  return (shared.wornFor.get(activityId) ?? []).some((id) => {
    const outfit = shared.outfits.get(id);
    return (
      outfit !== undefined &&
      (inLane(outfit, lane, shared.people) ||
        !shared.people.some((person) => person.id === outfit.person_id))
    );
  });
}

function place(
  span: Span,
  fromHour: number,
  slot: Placed<Span>,
): CSSProperties {
  return {
    top: `calc(var(--hour) * ${(span.start - fromHour * 60) / 60})`,
    height: `calc(var(--hour) * ${(span.end - span.start) / 60})`,
    left: `${(slot.column / slot.columns) * 100}%`,
    width: `${100 / slot.columns}%`,
  };
}

/** The outline of someone not dressed yet, for an empty slot. */
function GhostFigure({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 560"
      role="img"
      aria-label="Nothing chosen yet"
      className={className}
    >
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinejoin="round"
        strokeDasharray="16 12"
      >
        <ellipse cx="120" cy="52" rx="30" ry="36" />
        <path d="M82 118q38-18 76 0l22 150h-34l10 250h-36l-10-200-10 200H74l10-250H50z" />
      </g>
    </svg>
  );
}

function Figure({
  outfit,
  person,
}: {
  outfit: OutfitView;
  person: Person | null;
}) {
  return (
    <OutfitFigure
      pieces={outfit.pieces.map((piece) => ({
        id: piece.id,
        name: piece.name,
        slot: slotFor(piece),
        look: piece.look,
      }))}
      label={`${outfit.name} outfit`}
      styling={outfit.styling}
      figure={person ? figureOf(person.avatar) : undefined}
    />
  );
}

/** What is left to pack for an outfit, in a word. */
function packing(outfit: OutfitView): {
  left: number;
  text: string;
  tone: string;
} {
  const left = outfit.pieces.filter((piece) => !piece.packed).length;
  if (outfit.pieces.length === 0) {
    return { left, text: "No pieces yet", tone: "text-muted-foreground" };
  }
  return left === 0
    ? { left, text: "Packed", tone: "text-success" }
    : { left, text: `${left} to pack`, tone: "text-hot" };
}

function wearerOf(outfit: Outfit, people: Person[]): Person | null {
  return people.find((person) => person.id === outfit.person_id) ?? null;
}

/** An outfit standing in its stretch of the day. Tapping it opens dressing. */
function WearBlock({
  outfit,
  style,
  shared,
}: {
  outfit: OutfitView;
  style: CSSProperties;
  shared: Shared;
}) {
  const wearer = wearerOf(outfit, shared.people);
  const status = packing(outfit);
  return (
    <div className="@container absolute p-px" style={style}>
      <Link
        href={routes.outfit(shared.spaceKey, shared.tripId, outfit.id)}
        title={`${outfit.name} · ${status.text}`}
        aria-label={`${outfit.name}${wearer ? `, ${wearer.name}` : ""}. ${status.text}. Open to dress.`}
        className="relative flex h-full gap-1.5 rounded-xl border border-line bg-scene-ridge/70 p-1 transition-[border-color,transform] duration-150 hover:border-foreground/50 active:scale-[0.98]"
      >
        <span className="sticky top-2 block h-[min(100%,10.5rem,210cqw)] shrink-0 self-start @min-[6.5rem]:h-[min(100%,10.5rem,105cqw)]">
          <Figure outfit={outfit} person={wearer} />
        </span>
        <span className="sticky top-2 hidden min-w-0 flex-1 self-start pt-0.5 @min-[6.5rem]:block">
          <span className="as-typed line-clamp-2 text-[13px] leading-tight font-semibold">
            {outfit.name}
          </span>
          <span className={`label-tiny mt-0.5 block ${status.tone}`}>
            {status.text}
          </span>
          {status.left > 0 && (
            <span className="as-typed mt-1 hidden text-xs leading-snug text-muted-foreground @min-[11rem]:line-clamp-3">
              {outfit.pieces
                .filter((piece) => !piece.packed)
                .map((piece) => piece.name)
                .join(", ")}
            </span>
          )}
        </span>
        <span
          aria-hidden
          className={`absolute right-0.5 bottom-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-card px-1 text-[10px] leading-none font-bold tabular-nums shadow-sm @min-[6.5rem]:hidden ${status.tone}`}
        >
          {outfit.pieces.length === 0 ? (
            "–"
          ) : status.left === 0 ? (
            <Check className="size-3" strokeWidth={3} />
          ) : (
            status.left
          )}
        </span>
      </Link>
    </div>
  );
}

/** An empty slot beside a plan: nobody is dressed for it yet. */
function EmptySlot({
  activity,
  lane,
  shared,
  row = false,
}: {
  activity: Activity;
  lane: Lane;
  shared: Shared;
  /** In a row of its own height, not filling a stretch of hours. */
  row?: boolean;
}) {
  const who = lane.person?.name;
  return (
    <Sheet
      title={who ? `${who}, for ${activity.title}` : `For ${activity.title}`}
      triggerLabel={
        who
          ? `Choose what ${who} wears for ${activity.title}`
          : `Choose an outfit for ${activity.title}`
      }
      triggerClassName={`group grid w-full cursor-pointer place-items-center rounded-xl border border-dashed border-input text-muted-foreground transition-colors hover:border-foreground hover:text-foreground ${row ? "h-14" : "h-full"}`}
      trigger={
        <span className="flex h-full max-h-28 w-full items-center justify-center gap-2 p-0.5">
          <span className="relative grid h-full place-items-center">
            <GhostFigure className="h-full max-w-full opacity-45" />
            <span className="absolute grid size-5 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm transition-transform group-hover:scale-110">
              <Plus className="size-3.5" strokeWidth={2.5} />
            </span>
          </span>
          <span className="label-tiny hidden text-left @min-[8rem]:block">
            Pick an
            <br />
            outfit
          </span>
        </span>
      }
    >
      <OutfitPicker
        activity={activity}
        outfits={[...shared.outfits.values()]}
        worn={new Set(shared.wornFor.get(activity.id) ?? [])}
        people={shared.people}
        wearer={lane.person}
        spaceKey={shared.spaceKey}
      />
    </Sheet>
  );
}

/** When a plan starts, and when it ends if it says. */
function planTime(block: PlanBlock): { from: string; to?: string } | null {
  const { activity, leaving } = block;
  const time = leaving ? activity.end_time : activity.start_time;
  if (!time) return null;
  const stay = activity.category === "lodging" && activity.end_day !== null;
  return stay || !activity.end_time
    ? { from: formatTime(time) }
    : { from: formatTime(time), to: formatTime(activity.end_time) };
}

function planTitle(activity: Activity, leaving: boolean): string {
  return leaving ? `Check out of ${stayName(activity.title)}` : activity.title;
}

/** What a plan shows on the calendar, in a block or a row. */
function PlanFace({
  activity,
  leaving = false,
  time,
  lines,
}: {
  activity: Activity;
  leaving?: boolean;
  time?: { from: string; to?: string } | null;
  /** How many lines of the name fit. */
  lines: 1 | 2 | 3 | 4;
}) {
  const { icon: Icon, tint, label } = planKind(activity);
  const clamp = {
    1: "line-clamp-1",
    2: "line-clamp-2",
    3: "line-clamp-3",
    4: "line-clamp-4",
  };
  return (
    <span className="flex min-w-0 items-start gap-1.5 text-left">
      <span
        className={`hidden size-5 shrink-0 place-items-center rounded-md @min-[6rem]:grid ${tint}`}
      >
        <Icon className="size-3.5" aria-hidden />
      </span>
      <span className="min-w-0">
        <span
          className={`as-typed text-[13px] leading-[1.2] font-semibold ${clamp[lines]}`}
        >
          {planTitle(activity, leaving)}
        </span>
        {time && (
          <span className="label-tiny block truncate text-muted-foreground tabular-nums">
            {/* The kind in a word, where the block is wide enough for it. */}
            <span className="hidden @min-[11rem]:inline">{label} · </span>
            {time.from}
            {/* The end time gives way first when the block is narrow. */}
            {time.to && (
              <span className="hidden @min-[8.5rem]:inline"> – {time.to}</span>
            )}
          </span>
        )}
      </span>
    </span>
  );
}

const BLOCK =
  "flex h-full w-full cursor-pointer items-start overflow-hidden rounded-xl border border-l-[3px] border-line bg-card px-1.5 py-1 shadow-[0_1px_0_rgb(17_17_20/0.04)] transition-[border-color,transform] duration-150 hover:border-y-foreground/50 hover:border-r-foreground/50 active:scale-[0.98]";

/** A moment: a line across the lane at its time, named just under it. */
const MOMENT =
  "flex h-full w-full cursor-pointer items-start gap-1 overflow-hidden rounded-b-md border-t-2 px-1 pt-px text-left transition-colors hover:bg-card";

/** Getting up, lights out, checking in: what the line says. */
function MomentFace({ block }: { block: PlanBlock }) {
  const { activity, leaving } = block;
  const { icon: Icon } = planKind(activity);
  const time = planTime(block);
  return (
    <>
      <Icon
        className={`mt-0.5 size-3.5 shrink-0 ${KIND_COLOUR[activity.category].ink}`}
        aria-hidden
      />
      <span className="as-typed min-w-0 truncate text-[12px] leading-[1.35] font-semibold">
        {planTitle(activity, leaving)}
      </span>
      {time && (
        <span className="label-tiny hidden shrink-0 leading-[1.5] text-muted-foreground tabular-nums @min-[7.5rem]:inline">
          {time.from}
        </span>
      )}
    </>
  );
}

/** The plans of a day at their hours. */
function PlanLane({
  plans,
  fromHour,
  shared,
}: {
  plans: DayPlans;
  fromHour: number;
  shared: Shared;
}) {
  const hourPx = (shared.roomy ? HOUR_REM.roomy : HOUR_REM.compact) * 16;
  return (
    <div className="relative">
      {plans.timed.map((block) => {
        const height = ((block.end - block.start) / 60) * hourPx;
        return (
          <div key={block.key}>
            {block.leaveAt !== null && (
              <div
                className="pointer-events-none absolute border-l-2 border-dashed border-muted-foreground/50 pl-1"
                style={place(
                  { start: block.leaveAt, end: block.start },
                  fromHour,
                  block,
                )}
              >
                {block.start - block.leaveAt >= 20 && (
                  <span className="label-tiny block truncate text-muted-foreground">
                    On the way
                  </span>
                )}
              </div>
            )}
            <div
              className={`@container absolute ${block.moment ? "min-h-5 px-px" : "min-h-7 p-px"}`}
              style={place(block, fromHour, block)}
            >
              <PlanPanel
                activity={block.activity}
                outfits={[...shared.outfits.values()]}
                worn={new Set(shared.wornFor.get(block.activity.id) ?? [])}
                people={shared.people}
                spaceKey={shared.spaceKey}
                tripId={shared.tripId}
                tripMode={shared.tripMode}
                className={
                  block.moment
                    ? `${MOMENT} ${KIND_COLOUR[block.activity.category].line}`
                    : `${BLOCK} ${KIND_COLOUR[block.activity.category].edge}`
                }
              >
                {block.moment ? (
                  <MomentFace block={block} />
                ) : (
                  <PlanFace
                    activity={block.activity}
                    leaving={block.leaving}
                    time={height >= 44 ? planTime(block) : null}
                    lines={
                      Math.min(
                        Math.max(Math.floor((height - 24) / 16), 1),
                        4,
                      ) as 1 | 2 | 3 | 4
                    }
                  />
                )}
              </PlanPanel>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** What one person wears through the day, lined up with the plans. */
function WearLane({
  plans,
  lane,
  fromHour,
  shared,
}: {
  plans: DayPlans;
  lane: Lane;
  fromHour: number;
  shared: Shared;
}) {
  const worn = wearBlocks(plans.timed, (activityId) =>
    laneOutfits(activityId, lane, shared).map((outfit) => outfit.id),
  );
  const bare = sideBySide(
    lane.offers
      ? plans.timed.filter(
          (block) =>
            !block.leaving &&
            wantsOutfit(block.activity) &&
            !dressed(block.activity.id, lane, shared) &&
            !covered(block, worn),
        )
      : [],
  );
  return (
    <div className="relative border-l border-line/70">
      {worn.map((block) => {
        const outfit = shared.outfits.get(block.outfitId);
        return (
          outfit && (
            <WearBlock
              key={block.key}
              outfit={outfit}
              style={place(block, fromHour, block)}
              shared={shared}
            />
          )
        );
      })}
      {bare.map((block) => (
        <div
          key={block.key}
          className="@container absolute min-h-7 p-px"
          style={place(block, fromHour, block)}
        >
          <EmptySlot activity={block.activity} lane={lane} shared={shared} />
        </div>
      ))}
    </div>
  );
}

/** Plans with no hour yet, and where the night is spent. */
function AnyTime({ plans, shared }: { plans: DayPlans; shared: Shared }) {
  if (plans.anyTime.length === 0 && plans.staying.length === 0) return null;
  return (
    <div className="space-y-1 py-1.5">
      {plans.anyTime.map((activity) => (
        <div
          key={activity.id}
          className="grid items-stretch"
          style={{ gridTemplateColumns: "var(--lanes)" }}
        >
          <div className="@container p-px">
            <PlanPanel
              activity={activity}
              outfits={[...shared.outfits.values()]}
              worn={new Set(shared.wornFor.get(activity.id) ?? [])}
              people={shared.people}
              spaceKey={shared.spaceKey}
              tripId={shared.tripId}
              tripMode={shared.tripMode}
              className={`${BLOCK} ${activity.status === "idea" ? "border-dashed bg-transparent shadow-none" : ""}`}
            >
              <PlanFace
                activity={activity}
                time={activity.status === "idea" ? { from: "Maybe" } : null}
                lines={2}
              />
            </PlanPanel>
          </div>
          {shared.lanes.map((lane) => {
            const outfits = laneOutfits(activity.id, lane, shared);
            const offer =
              outfits.length === 0 &&
              lane.offers &&
              wantsOutfit(activity) &&
              !dressed(activity.id, lane, shared);
            return (
              <div
                key={lane.key}
                className="@container flex min-w-0 items-start justify-center gap-0.5 border-l border-line/70 p-px"
              >
                {outfits.map((outfit) => (
                  <Link
                    key={outfit.id}
                    href={routes.outfit(
                      shared.spaceKey,
                      shared.tripId,
                      outfit.id,
                    )}
                    title={`${outfit.name} · ${packing(outfit).text}`}
                    aria-label={`${outfit.name}. ${packing(outfit).text}. Open to dress.`}
                    className="block h-14 shrink-0 rounded-lg border border-line bg-scene-ridge/70 p-0.5 hover:border-foreground/50"
                  >
                    <Figure
                      outfit={outfit}
                      person={wearerOf(outfit, shared.people)}
                    />
                  </Link>
                ))}
                {offer && (
                  <EmptySlot
                    activity={activity}
                    lane={lane}
                    shared={shared}
                    row
                  />
                )}
              </div>
            );
          })}
        </div>
      ))}
      {plans.staying.map((stay) => (
        <p
          key={stay.id}
          className="flex items-center gap-1 px-1 text-xs text-muted-foreground"
        >
          <BedDouble className="size-3.5 shrink-0" aria-hidden />
          <span className="as-typed truncate">{stayName(stay.title)}</span>
        </p>
      ))}
    </div>
  );
}

/**
 * The trip as a calendar. Hours run down the page and each day is a column
 * with two sides: its plans on the left, and on the right a rail with one
 * narrow lane per person, where each outfit stands for as long as it is
 * worn. Tapping a plan opens it, tapping a figure opens dressing, and an
 * empty slot offers to pick what to wear.
 */
export function Calendar({
  days,
  hours,
  inTrip,
  dayHref,
  ...shared
}: Shared & {
  days: DayPlans[];
  /** The hours the grid runs from and to. */
  hours: { from: number; to: number };
  /** Days that are part of the trip, not before or after it. */
  inTrip: Set<string>;
  /** Where a day's heading goes: that day on its own. */
  dayHref: (day: string) => string;
}) {
  const { lanes, roomy } = shared;
  const count = hours.to - hours.from;
  // With outfits switched off there are no lanes and plans take the width.
  const rail = (lane: string) =>
    lanes.length > 0 ? ` repeat(${lanes.length}, ${lane})` : "";
  const laneColumns = roomy
    ? `minmax(0, 1.15fr)${rail("minmax(0, 1fr)")}`
    : `minmax(5.25rem, 1fr)${rail("minmax(2.25rem, 4rem)")}`;
  const dayWidth = roomy
    ? "minmax(0, 1fr)"
    : `minmax(${lanes.length > 0 ? 5.25 + lanes.length * 2.25 : 6.5}rem, 1fr)`;
  const hourLines = Array.from(
    { length: count - 1 },
    (_, index) => hours.from + index + 1,
  );
  const anyTime = days.some(
    (day) => day.anyTime.length > 0 || day.staying.length > 0,
  );

  return (
    <div className={roomy ? "" : "-mx-5 overflow-x-auto px-5 lg:mx-0 lg:px-0"}>
      <div
        className="grid"
        style={
          {
            "--hour": `${roomy ? HOUR_REM.roomy : HOUR_REM.compact}rem`,
            "--lanes": laneColumns,
            gridTemplateColumns: `3rem repeat(${days.length}, ${dayWidth})`,
          } as CSSProperties
        }
      >
        <div />
        {days.map(({ day }) => {
          const name = `${formatWeekday(day)}, ${formatMonthDay(day)}`;
          return (
            <header
              key={day}
              className={`border-l border-line pb-1 ${inTrip.has(day) ? "" : "opacity-60"}`}
            >
              <div className="flex items-center justify-between gap-1 pl-1.5">
                <h2 className="min-w-0">
                  <Link
                    href={dayHref(day)}
                    replace
                    scroll={false}
                    className="flex items-baseline gap-1.5 hover:underline"
                  >
                    <span className="font-display text-2xl leading-none">
                      {Number(day.slice(8))}
                    </span>
                    <span className="eyebrow truncate">
                      {roomy ? name : formatWeekday(day).slice(0, 3)}
                    </span>
                    <TodayMark day={day} roomy={roomy} />
                  </Link>
                </h2>
                <Sheet
                  title="New plan"
                  triggerLabel={`Add a plan for ${name}`}
                  triggerClassName="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                  trigger={<Plus className="size-4" />}
                >
                  <ActivityForm
                    action={saveActivity.bind(
                      null,
                      shared.spaceKey,
                      shared.tripId,
                      null,
                    )}
                    day={day}
                    tripMode={shared.tripMode}
                  />
                </Sheet>
              </div>
              <div
                className="grid"
                style={{ gridTemplateColumns: "var(--lanes)" }}
              >
                {lanes.length > 0 && (
                  <span className="label-tiny pl-1.5 text-muted-foreground">
                    Plans
                  </span>
                )}
                {lanes.map((lane) => (
                  <Link
                    key={lane.key}
                    href={lane.href}
                    replace
                    scroll={false}
                    title={`Show only ${lane.label}, or everyone again`}
                    className="label-tiny truncate border-l border-line/70 px-1 text-center text-muted-foreground hover:text-foreground"
                  >
                    {lane.label}
                  </Link>
                ))}
              </div>
            </header>
          );
        })}

        {anyTime && (
          <>
            <div className="label-tiny border-t border-line pt-2 pr-1.5 text-right leading-tight text-muted-foreground">
              Any time
            </div>
            {days.map((plans) => (
              <div key={plans.day} className="border-t border-l border-line">
                <AnyTime plans={plans} shared={shared} />
              </div>
            ))}
          </>
        )}

        <div
          className="relative border-t border-line"
          style={{ height: `calc(var(--hour) * ${count})` }}
          aria-hidden
        >
          {hourLines.map((hour) => (
            <span
              key={hour}
              className="label-tiny absolute right-1.5 -translate-y-1/2 whitespace-nowrap text-muted-foreground tabular-nums"
              style={{ top: `calc(var(--hour) * ${hour - hours.from})` }}
            >
              {hourLabel(hour)}
            </span>
          ))}
        </div>
        {days.map((plans) => (
          <section
            key={plans.day}
            aria-label={`${formatWeekday(plans.day)}, ${formatMonthDay(plans.day)}, by the hour`}
            className={`relative grid border-t border-l border-line ${inTrip.has(plans.day) ? "" : "bg-muted"}`}
            style={{
              gridTemplateColumns: "var(--lanes)",
              height: `calc(var(--hour) * ${count})`,
              backgroundImage:
                "linear-gradient(to bottom, transparent calc(100% - 1px), var(--border) calc(100% - 1px))",
              backgroundSize: "100% var(--hour)",
            }}
          >
            <PlanLane plans={plans} fromHour={hours.from} shared={shared} />
            {lanes.map((lane) => (
              <WearLane
                key={lane.key}
                plans={plans}
                lane={lane}
                fromHour={hours.from}
                shared={shared}
              />
            ))}
            <NowLine day={plans.day} fromHour={hours.from} toHour={hours.to} />
          </section>
        ))}
      </div>
    </div>
  );
}
