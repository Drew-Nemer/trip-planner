"use client";

import { Plus } from "lucide-react";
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
import { stayName } from "@/features/itinerary/days";
import { wantsOutfit } from "@/features/itinerary/kinds";
import { partOfDay } from "@/features/itinerary/loose-time";
import { ToLook } from "@/features/outfits/to-look";
import { useOwnPhoto } from "@/features/photos/own-photos";
import { useOpenPlan } from "@/features/plan-panel/panel-host";
import type { Activity } from "@/lib/database.types";
import {
  daysBetween,
  formatMonthDay,
  formatTime,
  formatWeekday,
} from "@/lib/dates";
import { cn } from "@/lib/utils";
import { PATH_HEIGHT } from "./day-path";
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
import type { Moment, TripDay } from "./moments";

/** A name this long is set smaller, so it stays clear of her head. */
const LONG_NAME = 11;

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
const outfitOn = (moment: Moment) => dressedFor(moment)?.outfit;

/** What she has on. */
export function wornOn(
  moment: Moment,
  looks: Record<string, Look>,
): Look | undefined {
  const worn = outfitOn(moment);
  return worn ? looks[worn] : undefined;
}

/** Short enough for a card: the place it is about opens with a tap. */
const nameOf = (stop: Stop) =>
  stop.checkOut
    ? "Check out"
    : stop.plan.category === "lodging"
      ? "Check in"
      : stop.name;

/** What the place they sleep at is called: some only wrote "Check in". */
const bedOf = ({ title, location }: Activity) => {
  const name = stayName(title);
  return /^check.?in$/i.test(name)
    ? (location?.split(",")[0].trim() ?? "Your bed")
    : name;
};

/** Everything on one day's stretch of the path, but for her. */
export function DayPage({
  day,
  index,
  moment,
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
  isHere,
  isAway,
  onDress,
}: {
  day: TripDay;
  index: number;
  moment: Moment;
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
  /** It is the day on screen. */
  isHere: boolean;
  /** She is being dressed, and everything around her has made way. */
  isAway: boolean;
  /** Dresses her here. False when that can't be: then her link is followed. */
  onDress: (outfitId: string) => boolean;
}) {
  const openPlan = useOpenPlan();
  const startAdding = useStartAdding();
  const { links } = who;
  const listHref = `${links.plan}?day=${day.day}`;
  const { heading, before, after } = moment;
  const name = formatWeekday(day.day);
  const look = wornOn(moment, looks);
  // In a dress under "Drive up" it has to say which later plan that is for.
  const ahead = after.find((stop) => stop === dressedFor(moment));
  const hers = dressedFor(moment) ?? heading;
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

      <div
        className={styles.heading}
        data-long={(heading?.name.length ?? 0) > LONG_NAME ? "" : undefined}
      >
        <div className={styles.onWide}>
          <h2 className="as-typed font-display text-4xl">{name}</h2>
          <p className={styles.lines}>{fact}</p>
        </div>
        <div className={styles.onPhone}>
          {heading ? (
            <button
              type="button"
              data-open-plan={heading.plan.id}
              onClick={() => openPlan(heading.plan.id)}
              className="block cursor-pointer text-left"
            >
              {moment.meanwhile && (
                <p className={cn(styles.lines, "flex whitespace-pre")}>
                  {!moment.meanwhile.until && "Now: "}
                  <span className="truncate">{moment.meanwhile.name}</span>
                  {moment.meanwhile.until && ` until ${moment.meanwhile.until}`}
                </p>
              )}
              <h2 className={cn(styles.name, "as-typed font-display text-4xl")}>
                {heading.name}
              </h2>
              {moment.lines.map((line, i) => (
                <p
                  key={line}
                  className={cn(styles.lines, i > 0 && styles.beside)}
                >
                  {line}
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
          className={cn(styles.place, !shape.own.onPhone && styles.onWide)}
          data-size={shape.own.spot.size}
          data-open-plan={heading.plan.id}
          style={at(shape.own.spot.x, shape.own.spot.foot)}
        >
          {card(heading, shape.own.spot)}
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
        {look ? (
          <Link
            href={look.href}
            aria-label={`Change ${look.name}${ahead ? ` for ${ahead.name}` : ""}`}
            data-touch-her={isHere ? "here" : undefined}
            className={styles.dress}
            onClick={(event) => {
              const worn = outfitOn(moment);
              // With a key held down it opens in a tab of its own.
              if (!worn || event.metaKey || event.ctrlKey || event.shiftKey)
                return;
              if (!onDress(worn)) return;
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
          heading &&
          wantsOutfit(heading.plan) &&
          !isOver(heading, who.plans, now) && (
            <ToLook
              plan={heading.plan}
              worn={heading.outfit ? [heading.outfit] : []}
              wearer={who.id || undefined}
              label={`Choose an outfit for ${heading.name}`}
              className={styles.dress}
            >
              <Hanger className="size-4.5" aria-hidden />
              Outfit
            </ToLook>
          )
        )}
      </div>

      {shape.bag && (
        <div
          className={cn(styles.place, styles.bagPhone)}
          style={at(shape.bag.x, shape.bag.foot)}
        >
          <BagCount {...bag} href={links.packing} />
        </div>
      )}
      {bagOnWide && shape.bagWide && (
        <div
          className={cn(styles.place, styles.bagWide)}
          data-back={shape.bagWide.foot < 400 ? "" : undefined}
          style={at(shape.bagWide.x, shape.bagWide.foot)}
        >
          <BagCount {...bag} href={links.packing} />
        </div>
      )}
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
