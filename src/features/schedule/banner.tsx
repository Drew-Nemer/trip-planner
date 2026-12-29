"use client";

import Image from "next/image";
import type { CSSProperties } from "react";
import type { Now } from "@/components/use-now";
import { Stands } from "@/features/day-list/stands";
import { useLooks } from "@/features/outfits/pick-look/looks-here";
import styles from "./calendar.module.css";
import type { CalendarDay, CalendarPlace, CalendarPlan } from "./calendar-plan";

/** With more buildings than this, a day's street is only roofs. */
const MOST = { phone: 3, wide: 4 };

const isGoing = ({ isMoment, status }: CalendarPlan) =>
  !isMoment && status !== "idea";

/**
 * The buildings that stand for a day, in the order of its plans. Where there
 * are too many, the booked and dressed ones stay.
 */
export function streetOf(
  { plans }: Pick<CalendarDay, "plans">,
  most: number,
): CalendarPlan[] {
  const going = plans.filter(isGoing);
  const weight = ({ status, worn }: CalendarPlan) =>
    Number(status === "booked" || status === "done") * 2 +
    Number(worn.length > 0);
  const kept = going
    .map((plan, index) => ({ plan, index }))
    .sort((a, b) => weight(b.plan) - weight(a.plan) || a.index - b.index)
    .slice(0, most)
    .sort((a, b) => a.index - b.index);
  return kept.map(({ plan }) => plan);
}

/**
 * The flat game board over the days: the scenery of each place, and a road
 * on which every plan's building stands above its own day. It slides with
 * the days, and a tap on a building goes to that plan.
 */
export function Banner({
  days,
  places,
  isPhone,
  now,
  onShow,
}: {
  days: CalendarDay[];
  places: CalendarPlace[];
  isPhone: boolean;
  now: Now | null;
  onShow: (plan: CalendarPlan, at: number) => void;
}) {
  const most = isPhone ? MOST.phone : MOST.wide;
  return (
    // The same plans stand below, each with its name and a way to open it.
    <div className={styles.banner} aria-hidden>
      {places.map(({ name, from, to, scenery }, index) => (
        <div
          key={`${from} ${name}`}
          className={styles.place}
          data-first={index === 0 || undefined}
          style={{ "--from": from, "--count": to - from + 1 } as CSSProperties}
        >
          {/* biome-ignore lint/performance/noImgElement: one fixed file, made for this size */}
          <img src={scenery} alt="" draggable={false} className={styles.view} />
        </div>
      ))}
      {places.length > 1 &&
        places.map(
          ({ name, from }) =>
            name && (
              <span
                key={`${from} ${name}`}
                className={`${styles.sign} ${styles.bannerSign}`}
                style={{ "--from": from } as CSSProperties}
              >
                {name}
              </span>
            ),
        )}
      <div className={styles.road} />
      {days.map((day, at) => (
        <div
          key={day.day}
          className={styles.street}
          style={{ "--at": at } as CSSProperties}
        >
          {streetOf(day, most).map((plan) => (
            <button
              key={plan.key}
              type="button"
              tabIndex={-1}
              onClick={() => onShow(plan, at)}
            >
              <Image
                src={plan.picture.image}
                alt=""
                unoptimized
                draggable={false}
              />
            </button>
          ))}
        </div>
      ))}
      <Walker days={days} most={most} now={now} />
    </div>
  );
}

/** She stands on the road where the trip has come to, in what she wears. */
function Walker({
  days,
  most,
  now,
}: {
  days: CalendarDay[];
  most: number;
  now: Now | null;
}) {
  const { looks } = useLooks();
  const at = days.findIndex(({ day }) => day === now?.today);
  if (!now || at < 0) return null;
  const street = streetOf(days[at], most);
  const passed = street.filter(
    ({ start, place }) => (start ?? place ?? 0) <= now.minutes,
  );
  const worn =
    passed.findLast(({ worn }) => worn.length > 0)?.worn ??
    days[at].plans.find(({ worn }) => worn.length > 0)?.worn;
  const first = looks.find(({ pieces }) => pieces.length > 0)?.outfit.id;
  const shown = worn?.[0] ?? first;
  if (!shown) return null;
  const along = street.length === 0 ? 0.5 : passed.length / street.length;
  return (
    <span
      className={styles.walker}
      style={
        { "--at": at + Math.min(Math.max(along, 0.06), 0.94) } as CSSProperties
      }
    >
      <Stands outfits={[shown]} className={styles.walkerFigure} />
    </span>
  );
}
