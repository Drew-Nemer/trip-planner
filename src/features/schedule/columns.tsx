"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import {
  type CSSProperties,
  type Ref,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import type { Now } from "@/components/use-now";
import { useShownDraft } from "@/features/add-plan/adding";
import { Stands } from "@/features/day-list/stands";
import { DAY_MINUTES } from "@/features/itinerary/slots";
import { planNear, useOpenPlan } from "@/features/plan-panel/panel-host";
import { formatMonthDay, formatWeekday } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { Banner } from "./banner";
import type { CalendarFacts } from "./calendar";
import styles from "./calendar.module.css";
import type { CalendarDay, CalendarPlan } from "./calendar-plan";
import {
  clock,
  firstHour,
  halfHourAt,
  hourLabel,
  isDark,
  skyFrom,
  snapped,
} from "./hours";
import { MissingStay } from "./missing";
import { type Landing, slotAt, withMoves } from "./moving";
import { isAnyTime, opensAt, placeDay, type Scale } from "./placing";
import { MomentLine, PlanBlock } from "./plan-block";
import { useDragPlan } from "./use-drag-plan";
import { useWindowSize } from "./use-screen";
import { useSlideDays } from "./use-slide-days";

/**
 * The same measures as in the styles, for what is worked out here. On a phone
 * the shortest plan has room for three small lines: its hour and its name. In a
 * tall one two lines of its name end at `named`, under its picture and its hour.
 */
const SIZES = {
  phone: {
    gutter: 38,
    day: 107,
    head: 214,
    hour: 43,
    least: 39,
    named: 78,
    figure: 62,
  },
  wide: {
    gutter: 58,
    day: 100,
    head: 251,
    hour: 34,
    least: 33,
    named: 87,
    figure: 78,
  },
};

/** How many days fit side by side with their names whole. */
export function mostAcross(isPhone: boolean, width: number): number {
  const { gutter, day } = isPhone ? SIZES.phone : SIZES.wide;
  return Math.max(1, Math.floor((width - gutter) / day));
}

/** A tall screen gives an hour more room, up to this. */
const TALLEST_HOUR = 56;
/** The place at night stands under the evening, from half past six. */
const NIGHT_HOURS = 5.5;
/** What lies under midnight on a computer: the night's foot is there. */
const FOOT = 62;
/** Where a missing bed asks for one, if the evening is free. */
const BEDTIME = 21 * 60;
const BED_PX = 40;
/** One plan in the band above the hours. */
const ANY_TIME_PX = 36;

export type ColumnsHandle = {
  /** Goes on, or back, by as many days as are on screen. */
  turn: (way: 1 | -1) => void;
};

/** A plan's moment on the calendar: before now, now, or still to come. */
export function whenIs(
  plan: CalendarPlan,
  now: Now | null,
): "over" | "now" | "ahead" {
  if (!now) return "ahead";
  if (plan.status === "done" || plan.day < now.today) return "over";
  if (plan.day > now.today || plan.start === null) return "ahead";
  const end = plan.isMoment ? plan.start : (plan.end ?? plan.start);
  if (now.minutes >= end && !(plan.isMoment && now.minutes === end)) {
    return "over";
  }
  return now.minutes >= plan.start && !plan.isMoment ? "now" : "ahead";
}

/**
 * A few days side by side under one sky, with the hours at the left and the
 * flat game board on top. It scrolls both ways in one box, so the board and
 * the days' names stay with their days.
 */
export function Columns({
  ref,
  facts,
  across,
  first,
  onDay,
  onMove,
}: {
  ref?: Ref<ColumnsHandle>;
  facts: CalendarFacts;
  /** How many days fit across the screen. */
  across: number;
  /** The first of them, counted from 0. */
  first: number;
  /** Told which day is at the left, after sliding. */
  onDay: (day: string) => void;
  onMove: (plan: CalendarPlan, to: Landing) => void;
}) {
  const { days, places, now, isPhone } = facts;
  const size = isPhone ? SIZES.phone : SIZES.wide;
  const { width, height } = useWindowSize(isPhone);
  const scroller = useRef<HTMLDivElement>(null);
  const draft = useShownDraft();

  const from = useMemo(
    () =>
      firstHour(
        days.flatMap(({ plans }) =>
          plans.flatMap(({ start }) => (start === null ? [] : [start])),
        ),
      ),
    [days],
  );
  const hour = isPhone
    ? size.hour
    : Math.min(
        Math.max((height - size.head) / (24 - Math.max(from, 7)), size.hour),
        TALLEST_HOUR,
      );
  const scale = useMemo<Scale>(
    () => ({ hour, least: size.least, line: 24, figure: size.figure }),
    [hour, size],
  );
  const toY = (minutes: number) => ((minutes - from * 60) / 60) * hour;

  // Where a plan would land. Only the box knows how far it has scrolled.
  const under = (
    plan: CalendarPlan,
    { x, top }: { x: number; top: number },
  ): Landing => {
    const box = scroller.current;
    const column = box?.querySelector("[data-column]");
    if (!box || !column) return { day: plan.day, start: null };
    const { left, width, top: sky } = column.getBoundingClientRect();
    const at = Math.floor((x - left) / width);
    const { day } = days[Math.min(Math.max(at, 0), days.length - 1)];
    // Still in the strip above the hours.
    if (isAnyTime(plan) && top - sky < band - ANY_TIME_PX / 2) {
      return { day, start: null };
    }
    const length = (plan.end ?? 60) - (plan.start ?? 0);
    const minutes = from * 60 + ((top - sky - band) / hour) * 60;
    return {
      day,
      start: Math.max(snapped(minutes, Math.min(length, 60)), from * 60),
    };
  };
  const { held, pickUp, onClickCapture } = useDragPlan({
    scroller,
    under,
    onDrop: onMove,
  });

  // While a plan is held, everything already stands as it will without it.
  const shown = useMemo(() => {
    const to = held?.to;
    const plan =
      to &&
      days.flatMap(({ plans }) => plans).find(({ key }) => key === held.key);
    return plan
      ? withMoves(days, [{ id: held.key, to: slotAt(plan, to.day, to.start) }])
      : days;
  }, [days, held]);
  const placed = useMemo(
    () => shown.map((day) => placeDay(day, scale, from * 60, held?.key)),
    [shown, scale, from, held?.key],
  );
  const all = days.flatMap(({ plans }) => plans);
  const inOrder = [
    ...all.filter(isAnyTime),
    ...all.filter((plan) => !isAnyTime(plan)),
  ];
  // As high as before one was picked up from there, so that the hours do not
  // jump under the finger.
  const band =
    Math.max(...days.map(({ plans }) => plans.filter(isAnyTime).length)) *
    ANY_TIME_PX;
  const where = new Map(
    placed.flatMap(({ plans, anyTime, isHeadAbove }, at) => [
      ...plans.map(
        (one) =>
          [one.plan.key, { at, one: { ...one, top: one.top + band } }] as const,
      ),
      ...anyTime.map((plan, index) => {
        const one = {
          plan,
          top: index * ANY_TIME_PX + 4,
          height: ANY_TIME_PX - 4,
          half: null,
          isShaded: isHeadAbove,
          headroom: size.figure,
        };
        return [plan.key, { at, one }] as const;
      }),
    ]),
  );
  const foot = Math.max(
    toY(DAY_MINUTES),
    ...placed.map(({ foot }, at) => foot + (days[at].isStayMissing ? 52 : 8)),
  );

  const slides = across < days.length;
  const last = days.length - across;
  const column = Math.max((width - size.gutter) / across, size.day);
  const scrollTo = (at: number, top?: number) => {
    const box = scroller.current;
    const column = box?.querySelector("[data-column]");
    if (!box || !column) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollTo({
      left: at * column.getBoundingClientRect().width,
      top,
      behavior: calm ? "instant" : "smooth",
    });
  };
  const atLeft = () => {
    const box = scroller.current;
    const column = box?.querySelector("[data-column]");
    if (!box || !column) return first;
    return Math.round(box.scrollLeft / column.getBoundingClientRect().width);
  };
  useImperativeHandle(ref, () => ({
    turn: (way) => {
      scrollTo(Math.min(Math.max(atLeft() + way * across, 0), last));
    },
  }));
  const show = (plan: CalendarPlan, at: number) => {
    const one = placed[at].plans.find(({ plan: { key } }) => key === plan.key);
    const left = atLeft();
    const isThere = at >= left && at < left + across;
    scrollTo(isThere ? left : at, Math.max((one?.top ?? 0) + band - 60, 0));
    const block = scroller.current?.querySelector(
      `[data-plan="${CSS.escape(plan.key)}"]`,
    );
    block?.animate(
      [
        { boxShadow: "0 0 0 3px #111114" },
        { boxShadow: "0 0 0 3px #11111400" },
      ],
      { duration: 1400, delay: 250, easing: "ease-in" },
    );
  };

  // It opens at 8, or at what is on earlier in the days in view, or at now,
  // and further down if a day would look empty.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when it opens; after that the finger decides
  useLayoutEffect(() => {
    const box = scroller.current;
    const column = box?.querySelector("[data-column]");
    if (!box || !column) return;
    const seen = days.slice(first, first + across);
    const starts = seen.flatMap(({ plans }) =>
      plans.flatMap(({ start }) => (start === null ? [] : [start])),
    );
    const early = Math.min(8 * 60, ...starts);
    const isToday = now && seen.some(({ day }) => day === now.today);
    // The menu at the foot of a phone lies over the hours.
    const menu = Number.parseFloat(getComputedStyle(box).scrollPaddingBottom);
    const room = box.clientHeight - size.head - (menu || 0);
    const line = isToday ? toY(now.minutes) - room * 0.4 : 0;
    const top = Math.max(early > from * 60 ? toY(early) - 14 : 0, line);
    // The rows above the hours are all there, or not at all: never cut.
    const whole = band > room / 3 ? band : 0;
    const inView = placed.slice(first, first + across);
    box.scrollTo({
      left: first * column.getBoundingClientRect().width,
      top: opensAt(top < band ? whole : top, inView, {
        strip: band,
        room,
        least: size.least,
        named: size.named,
        now: isToday ? band + toY(now.minutes) : null,
      }),
      behavior: "instant",
    });
    // An empty day's "+ Plan" stands at noon, or lower if that is out of sight.
    box.style.setProperty("--opened", `${box.scrollTop}px`);
  }, []);

  useSlideDays({ scroller, slides, first, last, width: column });

  // The day at the left goes with her to the other pages.
  useEffect(() => {
    const box = scroller.current;
    if (!box || !slides) return;
    let resting: ReturnType<typeof setTimeout>;
    let left = box.scrollLeft;
    const onScroll = () => {
      if (box.scrollLeft === left) return;
      left = box.scrollLeft;
      clearTimeout(resting);
      resting = setTimeout(() => {
        const column = box.querySelector("[data-column]");
        if (!column) return;
        const { width } = column.getBoundingClientRect();
        const day = days[Math.round(box.scrollLeft / width)]?.day;
        if (day) onDay(day);
      }, 200);
    };
    box.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(resting);
      box.removeEventListener("scroll", onScroll);
    };
  }, [days, slides, onDay]);

  const todayAt = days.findIndex(({ day }) => day === now?.today);
  const isNowShown = now && todayAt >= 0 && now.minutes >= from * 60;
  const isBusy =
    now && days[todayAt]?.plans.some((plan) => whenIs(plan, now) === "now");
  return (
    <div
      ref={scroller}
      className={styles.scroller}
      data-held={held ? "" : undefined}
      data-slides={slides || undefined}
      style={
        {
          "--across": across,
          "--count": days.length,
          "--hour": `${hour}px`,
          "--sky": skyFrom(from),
          "--sky-length": `${toY(DAY_MINUTES)}px`,
          "--band": `${band}px`,
        } as CSSProperties
      }
      onClickCapture={onClickCapture}
    >
      <div className={styles.stage}>
        <div className={styles.head}>
          <Banner
            days={shown}
            places={places}
            isPhone={isPhone}
            now={now}
            onShow={show}
          />
          <div className={styles.names}>
            <span className={styles.corner} />
            {days.map(({ day, high }) => (
              <Link
                key={day}
                href={facts.dayHref(day)}
                className={styles.dayName}
                aria-current={day === now?.today ? "date" : undefined}
                aria-label={`${formatWeekday(day)}, ${formatMonthDay(day)}${high === null ? "" : `, ${high}°`}`}
              >
                <span>
                  {day === now?.today
                    ? "Today"
                    : `${formatWeekday(day).slice(0, 3)} ${Number(day.slice(8))}`}
                </span>
                {high !== null && <small>{high}°</small>}
              </Link>
            ))}
          </div>
        </div>
        <div className={styles.sky} style={{ height: foot + band }}>
          {!isPhone &&
            places.map(({ from, to, name, night }, index) => {
              const count = to - from + 1;
              const tall = hour * NIGHT_HOURS + FOOT;
              const wide = (tall * night.desk.width) / night.desk.height;
              const fits = Math.ceil((count * column + 90) / wide);
              return (
                <div
                  key={`${from} ${name}`}
                  className={styles.nightPlace}
                  data-first={index === 0 || undefined}
                  style={
                    {
                      "--from": from,
                      "--count": count,
                      "--night": `url(${night.desk.src})`,
                      "--tall": `${tall}px`,
                      "--wide": `${wide}px`,
                    } as CSSProperties
                  }
                >
                  {Array.from({ length: fits }, (_, tile) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: they are all the same picture
                    <span key={tile} />
                  ))}
                </div>
              );
            })}
          {isNowShown && (
            <div className={styles.nowAt}>
              <time
                className={styles.nowTime}
                style={{ top: toY(now.minutes) + band }}
              >
                {clock(now.minutes)}
              </time>
            </div>
          )}
          <Hours
            from={from}
            band={band}
            toY={toY}
            now={isNowShown ? now.minutes : null}
          />
          <div
            className={styles.days}
            style={{ "--top": `${band}px` } as CSSProperties}
          >
            {days.map((day, at) => (
              <Column
                key={day.day}
                day={day}
                at={at}
                isEmpty={
                  shown[at].plans.every(({ isMoment }) => isMoment) &&
                  day.stands.length === 0
                }
                onAdd={(minutes) => facts.addAt(day.day, minutes)}
                minutesAt={(y) => from * 60 + ((y - band) / hour) * 60}
                noon={
                  toY(12 * 60) +
                  band +
                  (placed[at].lines.some(
                    ({ top }) => Math.abs(top + 12 - toY(12 * 60)) < 24,
                  )
                    ? 26
                    : 0)
                }
              />
            ))}
            {isNowShown && !isBusy && (
              <span
                className={styles.nowLine}
                style={
                  {
                    "--at": todayAt,
                    top: toY(now.minutes) + band,
                  } as CSSProperties
                }
              />
            )}
            {/* In the order they had before one was picked up: a plan that
                changes places in the page would lose the finger on it. */}
            {inOrder.flatMap(({ key }) => {
              const there = where.get(key);
              if (!there) return [];
              const { at, one } = there;
              const when = whenIs(one.plan, now);
              return [
                <PlanBlock
                  key={key}
                  placed={one}
                  at={at}
                  column={column}
                  isPhone={isPhone}
                  isNow={when === "now" && held?.key !== key}
                  isOver={when === "over"}
                  isHeld={held?.key === key}
                  isUrgent={facts.isUrgent(one.plan.day)}
                  onPointerDown={pickUp}
                />,
              ];
            })}
            {placed.map(({ lines, stands, folded }, at) => (
              <DayExtras
                key={days[at].day}
                {...{ lines, stands, folded, at, column, band, facts }}
                day={days[at]}
                stayTop={
                  Math.min(
                    Math.max(toY(BEDTIME), placed[at].foot + 6),
                    foot - BED_PX - 6,
                  ) + band
                }
              />
            ))}
            {draft?.at != null && days.some(({ day }) => day === draft.day) && (
              <div
                className={styles.draft}
                style={
                  {
                    "--at": days.findIndex(({ day }) => day === draft.day),
                    top: toY(draft.at) + band,
                    height: Math.max(
                      (((draft.until ?? draft.at + 60) - draft.at) / 60) * hour,
                      size.least,
                    ),
                  } as CSSProperties
                }
              >
                {draft.name}
              </div>
            )}
          </div>
        </div>
        <div className={styles.foot}>{facts.credits}</div>
      </div>
    </div>
  );
}

/** The hours down the left side, which stay when the days slide. */
function Hours({
  from,
  band,
  toY,
  now,
}: {
  from: number;
  band: number;
  toY: (minutes: number) => number;
  /** The time that stands among them, if it does. */
  now: number | null;
}) {
  const hours = Array.from({ length: 24 - from }, (_, index) => from + index);
  return (
    <div className={styles.hours} aria-hidden>
      {band > 0 && <span style={{ top: 18 }}>any time</span>}
      {hours.map((hour) => {
        const label = hourLabel(hour);
        const isUnderNow =
          now !== null && Math.abs(toY(now) - toY(hour * 60)) < 17;
        // The first one would stand half under the days' names.
        return label && hour > from && !isUnderNow ? (
          <span
            key={hour}
            style={{ top: toY(hour * 60) + band }}
            data-dark={isDark(hour * 60) || undefined}
          >
            {label}
          </span>
        ) : null;
      })}
    </div>
  );
}

/**
 * A day's free time: a tap adds a plan at that hour. Right beside a plan it
 * opens that one.
 */
function Column({
  day: { day },
  at,
  isEmpty,
  onAdd,
  minutesAt,
  noon,
}: {
  day: CalendarDay;
  at: number;
  isEmpty: boolean;
  onAdd: (minutes: number) => void;
  minutesAt: (y: number) => number;
  noon: number;
}) {
  const openPlan = useOpenPlan();
  return (
    <button
      type="button"
      data-column={day}
      className={styles.column}
      style={{ "--at": at } as CSSProperties}
      aria-label={`Add a plan on ${formatWeekday(day)}, ${formatMonthDay(day)}`}
      onClick={(event) => {
        const missed = planNear(event.nativeEvent);
        if (missed) {
          openPlan(missed);
          return;
        }
        // From the keyboard there is no place that was tapped.
        const { top } = event.currentTarget.getBoundingClientRect();
        onAdd(
          event.detail === 0 || isEmpty
            ? 12 * 60
            : halfHourAt(minutesAt(event.clientY - top)),
        );
      }}
    >
      {isEmpty && (
        <span
          className={styles.addHere}
          style={{ top: `max(${noon}px, var(--opened, 0px) + 8px)` }}
        >
          <Plus aria-hidden /> Plan
        </span>
      )}
    </button>
  );
}

/** What else stands on a day: its moments, its loose looks, a missing bed. */
function DayExtras({
  day,
  at,
  column,
  band,
  lines,
  stands,
  folded,
  stayTop,
  facts,
}: Pick<ReturnType<typeof placeDay>, "lines" | "stands" | "folded"> & {
  day: CalendarDay;
  at: number;
  /** How wide the columns are. */
  column: number;
  band: number;
  stayTop: number;
  facts: CalendarFacts;
}) {
  const { spaceKey, trip, now } = facts;
  const put = (top: number) =>
    ({ "--at": at, top: top + band }) as CSSProperties;
  return (
    <>
      {lines.map((line) => (
        <MomentLine
          key={line.plan.key}
          placed={{ ...line, top: line.top + band }}
          at={at}
          column={column}
          isPhone={facts.isPhone}
          isOver={whenIs(line.plan, now) === "over"}
        />
      ))}
      {stands.map(({ stand, top }) => (
        <Link
          key={stand.key}
          href={routes.outfit(spaceKey, trip.id, stand.key)}
          className={styles.stand}
          style={put(top)}
        >
          <span className={styles.title}>{stand.name}</span>
          <Stands outfits={[stand.key]} className={styles.figure} />
        </Link>
      ))}
      {folded.map(({ key, plans, top }) => (
        <Link
          key={key}
          href={facts.dayHref(day.day)}
          data-holds={plans.map(({ key }) => key).join(" ")}
          aria-label={`${plans.length} more at this time: ${plans.map(({ short }) => short).join(", ")}`}
          className={styles.more}
          style={put(top)}
        >
          {plans.length} more
        </Link>
      ))}
      {day.isStayMissing && (
        <div
          className={styles.stay}
          style={{ "--at": at, top: stayTop } as CSSProperties}
        >
          <MissingStay day={day} facts={facts} className={styles.stayButton}>
            Place to stay
          </MissingStay>
        </div>
      )}
    </>
  );
}
