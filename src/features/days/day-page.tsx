"use client";

import { ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { Hanger, PLAN_ICONS, PLAN_TINTS } from "@/components/icons";
import { BagCount, frost, StopCard } from "@/components/kit/day";
import { useStartAdding } from "@/features/add-plan/adding";
import { CHECK_IN, CHECK_OUT, sceneOf } from "@/features/board/scene-pictures";
import {
  isOver,
  type Look,
  leftToPack,
  type Now,
  type Stop,
} from "@/features/board/stops";
import { wantsOutfit } from "@/features/itinerary/kinds";
import { partOfDay } from "@/features/itinerary/loose-time";
import { ToLook } from "@/features/outfits/to-look";
import { useOwnPhoto } from "@/features/photos/own-photos";
import { useOpenPlan } from "@/features/plan-panel/panel-host";
import {
  daysBetween,
  formatMonthDay,
  formatTime,
  formatWeekday,
} from "@/lib/dates";
import { cn } from "@/lib/utils";
import { PATH_HEIGHT } from "./day-path";
import { DayRow, type RowStop } from "./day-row";
import type { Traveller } from "./days";
import styles from "./days.module.css";
import {
  DAY,
  type PathPoint,
  type Spot,
  type shapeOf,
  shareDown,
  TALL,
} from "./land";
import { bedOf, type Front, type Moment, type TripDay } from "./moments";

const at = (x: number, y: number) =>
  ({ "--x": x / DAY, "--y": shareDown(y) }) as CSSProperties;

/** Where they sleep, at the end of the path, while the night is to come. */
export const showsTonight = (day: TripDay, over: boolean, now: Now | null) =>
  day.tonight !== null && !over && !(now && day.day < now.today);

/** The plan she is dressed for: the heading one, or the nearest with a look. */
const dressedFor = ({ heading, before, after }: Moment) =>
  heading?.outfit
    ? heading
    : (before.findLast((stop) => stop.outfit) ??
      after.find((stop) => stop.outfit));

/** What she has on where three days stand side by side. */
export const outfitOn = (moment: Moment) => dressedFor(moment)?.outfit ?? null;

/** The plan she stands on the path for. */
export const standsFor = (
  moment: Moment,
  front: Front | null,
  wide: boolean,
) => (wide ? (dressedFor(moment) ?? moment.heading) : front?.stop);

/**
 * Whether that plan asks for an outfit and none is chosen. Then she is only an
 * outline, as she is in Outfits, instead of standing there in plain clothes
 * that nobody picked. On a plan that needs none she keeps those.
 */
export const isUndressed = (
  stop: Stop | null | undefined,
  look: Look | undefined,
  { plans, now }: { plans: Traveller["plans"]; now: Now | null },
): boolean =>
  Boolean(
    stop &&
      !look?.pieces.length &&
      (stop.outfit || wantsOutfit(stop.plan)) &&
      !isOver(stop, plans, now),
  );

/** Short enough for a card: the place it is about opens with a tap. */
const nameOf = (stop: Stop) =>
  stop.checkOut
    ? "Check out"
    : stop.plan.category === "lodging"
      ? "Check in"
      : stop.name;

/** On one line where it fits: "7:30 PM, leave by 7:25". */
const FITS = 32;
function onOneLine([where, what]: string[]): string[] {
  if (!what) return where ? [where] : [];
  const one = `${where}, ${what.charAt(0).toLowerCase()}${what.slice(1)}`;
  return one.length > FITS ? [where, what] : [one];
}

/**
 * Everything on one day's stretch of the path, but for her. On a phone one
 * plan is in front: its name at the top, her dressed for it, its picture
 * marked in the row at the foot. A computer has room for the plans on the path
 * itself.
 */
export function DayPage({
  day,
  index,
  moment,
  front,
  row,
  shape,
  stand,
  path,
  now,
  leaving,
  hasSnow,
  fact,
  looks,
  who,
  bag,
  bagOnWide,
  late,
  isWide,
  isHere,
  isAway,
  onFront,
  onDress,
}: {
  day: TripDay;
  index: number;
  moment: Moment;
  /** The plan in front on a phone. Null while nothing is decided. */
  front: Front | null;
  /** The whole day, for the row at the foot of a phone. */
  row: RowStop[];
  shape: ReturnType<typeof shapeOf>;
  stand: PathPoint;
  path: ReactNode;
  now: Now | null;
  /** The day the trip begins. */
  leaving: string;
  hasSnow: boolean;
  fact: string;
  looks: Record<string, Look>;
  who: Traveller;
  /** How much of what they pack is in. */
  bag: { packed: number; total: number };
  bagOnWide: boolean;
  /** What to do when they are behind, on the day it is today. */
  late: ReactNode;
  /** Three days stand side by side. */
  isWide: boolean;
  /** It is the day on screen. */
  isHere: boolean;
  /** She is being dressed, and everything around her has made way. */
  isAway: boolean;
  onFront: (id: string | null) => void;
  /** Dresses her here. False when that can't be: then her link is followed. */
  onDress: (outfitId: string) => boolean;
}) {
  const openPlan = useOpenPlan();
  const startAdding = useStartAdding();
  const { links } = who;
  const listHref = `${links.plan}?day=${day.day}`;
  const { heading, before, after } = moment;
  const name = formatWeekday(day.day);
  // Side by side she may wear what is for a later plan, and says for which.
  const ahead = isWide && after.find((stop) => stop === dressedFor(moment));
  const hers = standsFor(moment, front, isWide);
  const worn = isWide ? outfitOn(moment) : front?.wears;
  const look = worn ? looks[worn] : undefined;
  // What she still has on from before is not this plan's to change.
  const own = hers?.outfit ? looks[hers.outfit] : undefined;
  const isDone = hers && isOver(hers, who.plans, now);
  const spare = { x: stand.x - index * DAY, y: stand.y };
  const earlier = before.slice(before.length - shape.before.length);
  const later: (Stop | "tonight")[] = after.slice(0, shape.after.length);
  if (later.length < shape.after.length) later.push("tonight");
  // Ideas on a day with nothing decided stand on the path as maybes.
  const ideas = heading
    ? 0
    : after.filter(({ plan }) => plan.status === "idea").length;

  const card = (stop: Stop, spot: Spot) => (
    <PlanCard
      stop={stop}
      hasSnow={hasSnow}
      size={spot.size}
      done={isOver(stop, who.plans, now)}
      toPack={leftToPack(
        stop.outfit ? looks[stop.outfit] : undefined,
        now && daysBetween(now.today, leaving),
      )}
    />
  );

  return (
    <section
      className={styles.day}
      data-tight={shape.tight ? "" : undefined}
      data-away={isAway ? "" : undefined}
      aria-label={`${name}, ${formatMonthDay(day.day)}`}
    >
      <div
        data-stretch
        className={styles.path}
        style={{ "--drawn": PATH_HEIGHT / TALL } as CSSProperties}
      >
        {path}
      </div>

      <div className={styles.heading}>
        <div className={styles.onWide}>
          <h2 className="as-typed font-display text-4xl">{name}</h2>
          <p className={styles.lines}>{fact}</p>
        </div>
        <div className={styles.onPhone}>
          {front ? (
            <button
              type="button"
              data-open-plan={front.stop.plan.id}
              onClick={() => openPlan(front.stop.plan.id)}
              className="block cursor-pointer text-left"
            >
              {moment.meanwhile && front.stop === heading && (
                <p className={cn(styles.lines, "flex whitespace-pre")}>
                  {!moment.meanwhile.until && "Now: "}
                  <span className="truncate">{moment.meanwhile.name}</span>
                  {moment.meanwhile.until && ` until ${moment.meanwhile.until}`}
                </p>
              )}
              <h2 className={cn(styles.name, "as-typed font-display text-4xl")}>
                {front.stop.name}
              </h2>
              {onOneLine(front.lines).map((line, i, { length }) => (
                <p key={line} className={styles.lines}>
                  {line}
                  {i === length - 1 && (
                    <ChevronRight className={styles.opens} aria-hidden />
                  )}
                </p>
              ))}
            </button>
          ) : (
            <>
              <h2 className="as-typed font-display text-4xl">
                Nothing planned
              </h2>
              {ideas > 0 && (
                <Link
                  href={listHref}
                  className={cn(
                    styles.lines,
                    "block underline underline-offset-4",
                  )}
                >
                  {ideas === 1 ? "1 idea" : `${ideas} ideas`} to pick from
                </Link>
              )}
            </>
          )}
        </div>
        {late && <div className={styles.late}>{late}</div>}
      </div>

      {earlier.map((stop, i) => (
        <div
          key={stop.id}
          className={styles.place}
          data-size={shape.before[i].size}
          data-open-plan={stop.plan.id}
          style={at(shape.before[i].x, shape.before[i].foot)}
        >
          <More
            side="left"
            tall={i === 0 ? shape.earlier : 0}
            short={
              shape.before[0].size === "far"
                ? i === 1
                  ? shape.earlier + 1
                  : 0
                : i === 0
                  ? shape.earlier
                  : 0
            }
            href={listHref}
          />
          {card(stop, shape.before[i])}
        </div>
      ))}
      {later.map((stop, i) => {
        const spot = shape.after[i];
        const last = i === later.length - 1;
        const hidesLast = shape.after[shape.after.length - 1].size === "far";
        return (
          <div
            key={stop === "tonight" ? "tonight" : stop.id}
            className={styles.place}
            data-size={spot.size}
            data-open-plan={stop === "tonight" ? undefined : stop.plan.id}
            style={at(spot.x, spot.foot)}
          >
            <More
              side="right"
              tall={last ? shape.later : 0}
              short={
                hidesLast
                  ? i === later.length - 2
                    ? shape.later +
                      (later[later.length - 1] === "tonight" ? 0 : 1)
                    : 0
                  : last
                    ? shape.later
                    : 0
              }
              href={listHref}
            />
            {stop === "tonight" && day.tonight ? (
              <StopCard
                name={bedOf(day.tonight)}
                time="Tonight"
                scene={sceneOf(day.tonight, hasSnow)}
                size={spot.size}
                onClick={() => day.tonight && openPlan(day.tonight.id)}
                className={styles.card}
              />
            ) : (
              stop !== "tonight" && card(stop, spot)
            )}
          </div>
        );
      })}
      {heading && shape.own && (
        <div
          className={styles.place}
          data-size={shape.own.size}
          data-open-plan={heading.plan.id}
          style={at(shape.own.x, shape.own.foot)}
        >
          {card(heading, shape.own)}
        </div>
      )}
      {!heading && later.length === 0 && (
        <div className={styles.place} data-size="near" style={at(322, 600)}>
          <button
            type="button"
            aria-label={`Add a plan on ${name}`}
            aria-haspopup="dialog"
            className={styles.empty}
            onClick={() => startAdding({ adds: "plan", day: day.day })}
          >
            <Plus className="size-6" aria-hidden />
          </button>
        </div>
      )}

      <div className={styles.touch} style={at(spare.x, spare.y)}>
        {/* She stands for her plan, so a tap on her opens it. Dressing her is
            a button of its own, that says so. */}
        {hers && (
          <button
            type="button"
            data-open-plan={hers.plan.id}
            aria-label={`${who.name ?? "You"}, ${look ? `in ${look.name} ` : ""}for ${hers.name}`}
            className={styles.open}
            onClick={() => openPlan(hers.plan.id)}
          />
        )}
        {own && hers?.outfit ? (
          <Link
            href={own.href}
            aria-label={`Change ${own.name}${ahead ? ` for ${ahead.name}` : ""}`}
            data-touch-her={isHere ? "here" : undefined}
            className={styles.dress}
            onClick={(event) => {
              // With a key held down it opens in a tab of its own.
              if (event.metaKey || event.ctrlKey || event.shiftKey) return;
              if (!hers.outfit || !onDress(hers.outfit)) return;
              event.preventDefault();
              // Nobody has to wait for another page: `TapAnswer` need not know.
              event.nativeEvent.stopImmediatePropagation();
            }}
          >
            <Hanger className="size-4.5" aria-hidden />
            <span>
              Outfit
              {ahead && <small>for {ahead.name}</small>}
            </span>
          </Link>
        ) : (
          hers &&
          wantsOutfit(hers.plan) &&
          !isDone && (
            <ToLook
              plan={hers.plan}
              worn={hers.outfit ? [hers.outfit] : []}
              wearer={who.id || undefined}
              label={`Choose an outfit for ${hers.name}`}
              className={styles.dress}
            >
              <Hanger className="size-4.5" aria-hidden />
              Outfit
            </ToLook>
          )
        )}
      </div>

      {bagOnWide && shape.bag && (
        <div
          className={cn(styles.place, styles.bagWide)}
          data-back={shape.bag.foot < 400 ? "" : undefined}
          style={at(shape.bag.x, shape.bag.foot)}
        >
          <BagCount {...bag} href={links.packing} />
        </div>
      )}

      <DayRow
        name={name}
        stops={row}
        front={front?.stop.id ?? null}
        hasSnow={hasSnow}
        onFront={onFront}
        onAdd={() => startAdding({ adds: "plan", day: day.day })}
      />
    </section>
  );
}

/** A plan as a card on the path, with her own photo of it if there is one. */
function PlanCard({
  stop,
  hasSnow,
  ...card
}: { stop: Stop; hasSnow: boolean } & Pick<
  ComponentProps<typeof StopCard>,
  "size" | "done" | "toPack"
>) {
  const { plan, time, checkOut } = stop;
  const openPlan = useOpenPlan();
  const photo = useOwnPhoto(plan.id);
  return (
    <>
      {plan.status === "skipped" && <span className="sr-only">Skipped:</span>}
      <StopCard
        {...card}
        name={nameOf(stop)}
        time={time ? formatTime(time) : (partOfDay(plan) ?? "Any time")}
        photo={photo}
        scene={
          checkOut
            ? CHECK_OUT
            : plan.category === "lodging"
              ? CHECK_IN
              : sceneOf(plan, hasSnow)
        }
        icon={PLAN_ICONS[plan.category]}
        tint={PLAN_TINTS[plan.category]}
        maybe={plan.status === "idea"}
        onClick={() => openPlan(plan.id)}
        className={cn(styles.card, plan.status === "skipped" && styles.skipped)}
      />
    </>
  );
}

/** "+2" on the card at the end of a side, for the plans with no card. */
function More({
  side,
  tall,
  short,
  href,
}: {
  side: "left" | "right";
  tall: number;
  /** The same on a short screen, where a side has one card less. */
  short: number;
  href: string;
}) {
  return (["tall", "short"] as const).map((screen) => {
    const count = screen === "tall" ? tall : short;
    return count > 0 ? (
      <Link
        key={screen}
        href={href}
        data-more={screen}
        data-side={side}
        aria-label={`${count} more on the plan`}
        className={cn(frost("words"), styles.more)}
      >
        +{count}
      </Link>
    ) : null;
  });
}
