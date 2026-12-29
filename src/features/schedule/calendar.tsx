import { BedDouble, Check, Plus } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { AREA_ICONS, PLAN_TINTS } from "@/components/icons";
import { Sheet } from "@/components/sheet";
import { quickAddActivity, saveActivity } from "@/features/itinerary/actions";
import { stayName } from "@/features/itinerary/days";
import { planKind, wantsOutfit } from "@/features/itinerary/kinds";
import { slotFor } from "@/features/outfits/garments";
import { GhostFigure } from "@/features/outfits/ghost-figure";
import { packingState } from "@/features/outfits/looks";
import { OutfitFigure } from "@/features/outfits/outfit-figure";
import { type OutfitView, shownPieces } from "@/features/outfits/queries";
import { OpenPlan } from "@/features/plan-panel/panel-host";
import { figureOf } from "@/features/spaces/avatar";
import { Goers } from "@/features/who-goes/faces";
import { goesTo, saidGoers } from "@/features/who-goes/who-goes";
import type {
  Activity,
  Outfit,
  Person,
  TravelMode,
} from "@/lib/database.types";
import { formatMonthDay, formatTime, formatWeekday } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { AddPlan, type AddTo, FreeHours } from "./add-plan";
import {
  covered,
  type DayPlans,
  foldsOf,
  hourLabel,
  type Piled,
  type Placed,
  type PlanBlock,
  pile,
  type Span,
  sideBySide,
  wearBlocks,
} from "./layout";
import { NowLine, TodayMark } from "./now-line";
import { OutfitPicker } from "./outfit-picker";
import { ShowAdded } from "./show-added";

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

function hourPx({ roomy }: Shared): number {
  return (roomy ? HOUR_REM.roomy : HOUR_REM.compact) * 16;
}

type PiledPlan = Piled<Placed<PlanBlock>>;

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

/** Whether a lane shows an empty slot for a plan nobody is dressed for. */
function missesOutfit(activity: Activity, lane: Lane, shared: Shared) {
  return (
    lane.offers &&
    wantsOutfit(activity) &&
    (!lane.person ||
      goesTo(saidGoers(shared.people)(activity), lane.person.id)) &&
    !dressed(activity.id, lane, shared)
  );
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

function Figure({
  outfit,
  person,
}: {
  outfit: OutfitView;
  person: Person | null;
}) {
  return (
    <OutfitFigure
      pieces={shownPieces(outfit).map((piece) => ({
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

function wearerOf(outfit: Outfit, people: Person[]): Person | null {
  return people.find((person) => person.id === outfit.person_id) ?? null;
}

/**
 * Plans at the same hour stand side by side once each gets six rem of the
 * column, and lie over each other in anything narrower. By how many columns
 * that takes: the switch itself, and what is only shown on either side of it.
 */
const SPLIT = {
  2: {
    on: "@min-[12rem]/plans:[--split:1]",
    piled: "@min-[12rem]/plans:hidden",
    split: "hidden @min-[12rem]/plans:block",
  },
  3: {
    on: "@min-[18rem]/plans:[--split:1]",
    piled: "@min-[18rem]/plans:hidden",
    split: "hidden @min-[18rem]/plans:block",
  },
  4: {
    on: "@min-[24rem]/plans:[--split:1]",
    piled: "@min-[24rem]/plans:hidden",
    split: "hidden @min-[24rem]/plans:block",
  },
};

function splitOf(block: { splitsAt: number }) {
  return block.splitsAt < 2
    ? null
    : SPLIT[Math.min(block.splitsAt, 4) as keyof typeof SPLIT];
}

/** How far a plan stands in from the edge, for each one it lies over. */
const STEP_REM = 0.375;

/** Its place in the pile, moving to its place in the row as `--split` turns 1. */
function placeInPile(
  block: Piled<Placed<Span>>,
  fromHour: number,
): CSSProperties {
  const either = (piled: string, split: string) =>
    `calc(${piled} * (1 - var(--split)) + ${split} * var(--split))`;
  const hours = (minutes: number) => `var(--hour) * ${minutes / 60}`;
  const share = 100 / block.columns;
  const step = block.column * STEP_REM;
  return {
    top: either(
      hours(block.top - fromHour * 60),
      hours(block.start - fromHour * 60),
    ),
    height: either(
      hours(block.foot - block.top),
      hours(block.end - block.start),
    ),
    left: either(`${step}rem`, `${share * block.column}%`),
    width: either(`(100% - ${step}rem)`, `${share}%`),
  };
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
  const status = packingState(outfit);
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
  const Hanger = AREA_ICONS.outfits;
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
            {/* A hanger, so it is not taken for the button that adds a plan. */}
            <span className="absolute grid size-6 place-items-center rounded-full border border-line bg-card text-foreground shadow-sm transition-transform group-hover:scale-110">
              <Hanger className="size-3.5" aria-hidden />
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

const CLAMP = {
  1: "line-clamp-1",
  2: "line-clamp-2",
  3: "line-clamp-3",
  4: "line-clamp-4",
};

/** What a plan shows on the calendar, in a block or a row. */
function PlanFace({
  activity,
  people,
  leaving = false,
  time,
  lines,
}: {
  activity: Activity;
  people: Person[];
  leaving?: boolean;
  time?: { from: string; to?: string } | null;
  /** How many lines of the name fit. */
  lines: 1 | 2 | 3 | 4;
}) {
  const { icon: Icon, tint, label } = planKind(activity);
  return (
    <span className="flex min-w-0 items-start gap-1.5 text-left">
      <span
        className={`hidden size-5 shrink-0 place-items-center rounded-md @min-[7.5rem]:grid ${tint}`}
      >
        <Icon className="size-3.5" aria-hidden />
      </span>
      <span className="min-w-0">
        <span
          className={`as-typed text-[13px] leading-[1.2] font-semibold ${CLAMP[lines]}`}
        >
          {/* A narrow block has no room beside the name, so the icon leads it. */}
          <KindIcon
            activity={activity}
            className="mr-1 inline size-3.5 align-[-0.15em] @min-[7.5rem]:hidden"
          />
          {planTitle(activity, leaving)}
          <Goers
            plan={activity}
            people={people}
            size="size-4"
            className="ml-1"
          />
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

/**
 * What kind of plan it is. The icon carries all of the colour: blocks and
 * lines stay neutral, whatever they are for.
 */
function KindIcon({
  activity,
  className,
}: {
  activity: Activity;
  className: string;
}) {
  const { icon: Icon } = planKind(activity);
  return (
    <Icon
      className={`icon-ink ${PLAN_TINTS[activity.category]} ${className}`}
      aria-hidden
    />
  );
}

const BLOCK =
  "flex h-full w-full cursor-pointer items-start overflow-hidden rounded-xl border border-line bg-card px-1.5 py-1 shadow-[0_1px_0_rgb(17_17_20/0.04)] transition-[border-color,transform] duration-150 hover:border-foreground/50 active:scale-[0.98]";

/** A moment: a line across the lane at its time, named just under it. */
const MOMENT =
  "flex h-full w-full cursor-pointer items-start gap-1 overflow-hidden rounded-b-md border-t-2 border-foreground/35 px-1 pt-px text-left transition-colors hover:bg-card";

/** Getting up, lights out, checking in: what the line says. */
function MomentFace({ block }: { block: PlanBlock }) {
  const { activity, leaving } = block;
  const time = planTime(block);
  return (
    <>
      <KindIcon activity={activity} className="mt-0.5 size-3.5 shrink-0" />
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

/** Everything the ways of adding a plan need to know about a day. */
function addTo(day: string, shared: Shared): AddTo {
  const { spaceKey, tripId, tripMode } = shared;
  return {
    day,
    name: `${formatWeekday(day)}, ${formatMonthDay(day)}`,
    tripMode,
    onAdd: quickAddActivity.bind(null, spaceKey, tripId, day),
    onSave: saveActivity.bind(null, spaceKey, tripId, null),
  };
}

/** Room for a time with a name under it. */
const STRIP_PX = 46;

/** At most four lines of a name, and never none. */
function linesIn(px: number): 1 | 2 | 3 | 4 {
  return Math.min(Math.max(Math.floor(px / 16), 1), 4) as 1 | 2 | 3 | 4;
}

/**
 * A plan in a pile: its time first, since it may have slid down from its
 * hour, then its name across the full width.
 */
function PiledFace({
  block,
  height,
  people,
}: {
  block: PlanBlock;
  height: number;
  people: Person[];
}) {
  return (
    <>
      <span className="label-tiny flex items-center gap-1 text-muted-foreground tabular-nums">
        <KindIcon activity={block.activity} className="size-3.5 shrink-0" />
        <span className="truncate">{planTime(block)?.from}</span>
        <Goers plan={block.activity} people={people} size="size-4" />
      </span>
      <span
        className={`as-typed text-left text-[13px] leading-[1.2] font-semibold ${CLAMP[linesIn(height - 26)]}`}
      >
        {planTitle(block.activity, block.leaving)}
      </span>
    </>
  );
}

/** Tapping what is inside opens the plan. */
function Opens({
  activity,
  className,
  children,
}: {
  activity: Activity;
  className: string;
  children: ReactNode;
}) {
  return (
    <OpenPlan
      id={activity.id}
      label={`${activity.title}. Open this plan.`}
      className={className}
    >
      {children}
    </OpenPlan>
  );
}

/** The plans of a day at their hours. */
function PlanLane({
  plans,
  piled,
  hours,
  shared,
}: {
  plans: DayPlans;
  piled: PiledPlan[];
  hours: { from: number; to: number };
  shared: Shared;
}) {
  const fromHour = hours.from;
  const toPx = (minutes: number) => (minutes / 60) * hourPx(shared);
  const folds = foldsOf(piled);
  return (
    <div className="@container/plans relative">
      <FreeHours
        to={addTo(plans.day, shared)}
        fromHour={hours.from}
        toHour={hours.to}
      />
      {piled.map((block) => {
        const splits = splitOf(block);
        const height = toPx(block.end - block.start);
        return (
          <div
            key={block.key}
            className={`[--split:0] ${splits?.on ?? ""} ${block.folded ? splits?.split : ""}`}
          >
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
              data-plan={block.leaving ? undefined : block.activity.id}
              className={`@container absolute ${block.moment ? "min-h-5 px-px" : "min-h-7 p-px"}`}
              style={placeInPile(block, fromHour)}
            >
              <Opens
                activity={block.activity}
                className={block.moment ? MOMENT : BLOCK}
              >
                {block.moment ? (
                  <MomentFace block={block} />
                ) : (
                  <>
                    {splits && (
                      <span className={`min-w-0 flex-1 ${splits.piled}`}>
                        <PiledFace
                          block={block}
                          height={toPx(block.inSight)}
                          people={shared.people}
                        />
                      </span>
                    )}
                    <span className={`min-w-0 flex-1 ${splits?.split ?? ""}`}>
                      <PlanFace
                        activity={block.activity}
                        people={shared.people}
                        leaving={block.leaving}
                        time={height >= 44 ? planTime(block) : null}
                        lines={linesIn(height - 24)}
                      />
                    </span>
                  </>
                )}
              </Opens>
            </div>
          </div>
        );
      })}
      {folds.map(({ under, blocks }) => (
        <div
          key={under.key}
          data-holds={blocks.map((block) => block.activity.id).join(" ")}
          className={`absolute right-0 left-1.5 z-10 ${splitOf(under)?.piled}`}
          style={{
            top: `calc(var(--hour) * ${(under.top + under.inSight - fromHour * 60) / 60})`,
          }}
        >
          <Sheet
            title={`Also on ${formatWeekday(plans.day)}, ${formatMonthDay(plans.day)}`}
            triggerLabel={`${blocks.length} more at the same time`}
            triggerClassName="press label-tiny flex h-6 cursor-pointer items-center rounded-full border border-foreground bg-card px-2 whitespace-nowrap"
            trigger={`+${blocks.length} more`}
          >
            <ul className="space-y-2">
              {blocks.map((block) => (
                <li key={block.key} className="@container">
                  <Opens
                    activity={block.activity}
                    className={`${BLOCK} min-h-11`}
                  >
                    <PlanFace
                      activity={block.activity}
                      people={shared.people}
                      leaving={block.leaving}
                      time={planTime(block)}
                      lines={2}
                    />
                  </Opens>
                </li>
              ))}
            </ul>
          </Sheet>
        </div>
      ))}
    </div>
  );
}

/**
 * What one person wears through the day, lined up with the plans. Beside a
 * pile each outfit stands next to the part of its plan that is in sight.
 */
function WearLane({
  plans,
  piled,
  lane,
  fromHour,
  shared,
}: {
  plans: DayPlans;
  piled: PiledPlan[];
  lane: Lane;
  fromHour: number;
  shared: Shared;
}) {
  const beside = piled
    .filter((block) => !block.folded)
    .map((block) => ({
      ...block,
      start: block.top,
      end: block.top + block.inSight,
    }));
  const wear = { lane, fromHour, shared };
  return (
    <div className="@container/wear relative border-l border-line/70">
      <div className="contents @min-[8rem]/wear:hidden">
        <Worn blocks={beside} {...wear} />
      </div>
      {/* Only a day on its own ever gets this much room. */}
      {shared.roomy && (
        <div className="hidden @min-[8rem]/wear:contents">
          <Worn blocks={plans.timed} {...wear} />
        </div>
      )}
    </div>
  );
}

/** Outfits for as long as they are worn, and a slot where one is missing. */
function Worn({
  blocks,
  lane,
  fromHour,
  shared,
}: {
  blocks: PlanBlock[];
  lane: Lane;
  fromHour: number;
  shared: Shared;
}) {
  const worn = wearBlocks(blocks, (activityId) =>
    laneOutfits(activityId, lane, shared).map((outfit) => outfit.id),
  );
  const bare = sideBySide(
    blocks.filter(
      (block) =>
        !block.leaving &&
        missesOutfit(block.activity, lane, shared) &&
        !covered(block, worn),
    ),
  );
  return (
    <>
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
    </>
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
          <div className="@container p-px" data-plan={activity.id}>
            <Opens
              activity={activity}
              className={`${BLOCK} ${activity.status === "idea" ? "border-dashed bg-transparent shadow-none" : ""}`}
            >
              <PlanFace
                activity={activity}
                people={shared.people}
                time={activity.status === "idea" ? { from: "Maybe" } : null}
                lines={2}
              />
            </Opens>
          </div>
          {shared.lanes.map((lane) => {
            const outfits = laneOutfits(activity.id, lane, shared);
            const offer =
              outfits.length === 0 && missesOutfit(activity, lane, shared);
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
                    title={`${outfit.name} · ${packingState(outfit).text}`}
                    aria-label={`${outfit.name}. ${packingState(outfit).text}. Open to dress.`}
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
 * worn. Tapping a plan opens it, tapping a free hour adds one there, tapping
 * a figure opens dressing, and an empty slot offers to pick what to wear.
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
    : `minmax(6.5rem, 1fr)${rail("minmax(2.25rem, 4rem)")}`;
  const dayWidth = roomy
    ? "minmax(0, 1fr)"
    : `minmax(${6.5 + lanes.length * 2.25}rem, 1fr)`;
  const hourLines = Array.from(
    { length: count - 1 },
    (_, index) => hours.from + index + 1,
  );
  const anyTime = days.some(
    (day) => day.anyTime.length > 0 || day.staying.length > 0,
  );

  return (
    <div className={roomy ? "" : "-mx-5 overflow-x-auto px-5 lg:mx-0 lg:px-0"}>
      <ShowAdded
        days={days.map(({ day }) => day).join()}
        plans={days.flatMap(({ timed, anyTime }) =>
          [...timed.map(({ activity }) => activity), ...anyTime].map(
            ({ id, title, created_at }) => ({ id, title, created_at }),
          ),
        )}
      />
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
              className={`@container border-l border-line pb-1 ${inTrip.has(day) ? "" : "opacity-60"}`}
            >
              <div className="flex min-h-8 items-center justify-between gap-1 pl-1.5">
                <h2 className="min-w-0">
                  <Link
                    href={dayHref(day)}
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
                {/* A day on its own has the typing box above it instead. */}
                {!roomy && (
                  <AddPlan to={addTo(day, shared)}>
                    <Plus className="size-3.5" strokeWidth={2.5} aria-hidden />
                    <span className="hidden pr-0.5 @min-[9rem]:inline">
                      Plan
                    </span>
                  </AddPlan>
                )}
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
        {days.map((plans) => {
          const piled = pile(plans.timed, (STRIP_PX / hourPx(shared)) * 60);
          return (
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
              <PlanLane
                plans={plans}
                piled={piled}
                hours={hours}
                shared={shared}
              />
              {lanes.map((lane) => (
                <WearLane
                  key={lane.key}
                  plans={plans}
                  piled={piled}
                  lane={lane}
                  fromHour={hours.from}
                  shared={shared}
                />
              ))}
              <NowLine
                day={plans.day}
                fromHour={hours.from}
                toHour={hours.to}
              />
            </section>
          );
        })}
      </div>
    </div>
  );
}
