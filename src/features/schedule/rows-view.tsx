"use client";

import { Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, useLayoutEffect } from "react";
import { Stands } from "@/features/day-list/stands";
import { OpenPlan } from "@/features/plan-panel/panel-host";
import { formatMonthDay, formatWeekday } from "@/lib/dates";
import { routes } from "@/lib/routes";
import type { CalendarFacts } from "./calendar";
import styles from "./calendar.module.css";
import type { CalendarDay, CalendarPlace } from "./calendar-plan";
import { whenIs } from "./columns";
import { isDark } from "./hours";
import { MissingLook, MissingStay } from "./missing";
import { PlanGoers, PlanMark } from "./plan-block";
import {
  isInRow,
  namesOf,
  placeRow,
  ROW_HOURS,
  type RowScale,
  signSpot,
  xAt,
} from "./rows";
import { sayPlan } from "./say-plan";
import { useWindowSize } from "./use-screen";

/** The dashed "Plan" of an empty day, on a phone and on a computer. */
const ADD = { phone: 104, wide: 40 };
/** About how wide a letter under the road is. */
const LETTER = 6.9;

/**
 * The whole trip, one row for each day: morning at the left, night at the
 * right, and everything at its hour in between. Only what is missing says so.
 */
export function Rows({
  facts,
  openOn,
}: {
  facts: CalendarFacts;
  /** The day to bring into view, if one was asked for. */
  openOn: string | null;
}) {
  const { days, places, isPhone } = facts;
  const { width } = useWindowSize(isPhone);
  const scale: RowScale = { width, isWide: !isPhone };
  useLayoutEffect(() => {
    if (!openOn || window.scrollY > 0) return;
    const row = document.querySelector<HTMLElement>(`[data-row="${openOn}"]`);
    const box = row?.getBoundingClientRect();
    if (!row || !box || box.height === 0) return;
    if (box.bottom > window.innerHeight - 90) {
      row.scrollIntoView({ block: "center", behavior: "instant" });
    }
  }, [openOn]);
  return (
    <div data-view-page="" className={styles.rows}>
      <div className={styles.rowHours} aria-hidden>
        {(isPhone ? ROW_HOURS.phone : ROW_HOURS.wide).map(({ at, label }) => (
          <span
            key={label}
            style={{
              left: `${(xAt(at, { ...scale, width: 1 }) * 100).toFixed(2)}%`,
            }}
            data-dark={isDark(at) || undefined}
          >
            {label}
          </span>
        ))}
      </div>
      <ol>
        {days.map((day, at) => (
          <Row
            key={day.day}
            day={day}
            facts={facts}
            scale={scale}
            place={places.find(({ from, to }) => from <= at && at <= to)}
            isArrival={places.some(({ from }) => from === at)}
          />
        ))}
      </ol>
      {facts.credits}
    </div>
  );
}

function Row({
  day,
  facts,
  scale,
  place,
  isArrival,
}: {
  day: CalendarDay;
  facts: CalendarFacts;
  scale: RowScale;
  place: CalendarPlace | undefined;
  /** The first day in its place, which then hangs out its sign. */
  isArrival: boolean;
}) {
  const { spaceKey, trip, now, isPhone, isUrgent, dayHref, addAt } = facts;
  const { isWide, width } = scale;
  const placed = placeRow(day, scale);
  const isEmpty = placed.items.length === 0;
  const addWidth = isPhone ? ADD.phone : ADD.wide;
  const addLeft =
    xAt(12 * 60, scale) + (isPhone ? 16 : 0) - (isPhone ? 0 : addWidth / 2);
  const sign =
    isArrival && place?.name
      ? signSpot(
          place.name,
          placed,
          scale,
          isEmpty ? [{ from: addLeft - 6, to: addLeft + addWidth + 6 }] : [],
        )
      : null;
  const night = place && (isWide ? place.night.desk : place.night.phone);
  const { names, more } = namesOf(day, (width - 70) / LETTER);
  const weekday = formatWeekday(day.day);
  const going = day.plans.filter(isInRow).map(({ title }) => title);
  return (
    <li
      data-row={day.day}
      data-today={day.day === now?.today || undefined}
      data-over={(now && day.day < now.today) || undefined}
      className={styles.row}
    >
      <Link
        href={dayHref(day.day)}
        className={styles.rowLink}
        aria-label={`${weekday}, ${formatMonthDay(day.day)}. ${going.length > 0 ? going.join(", ") : "Nothing planned"}`}
      />
      <div
        className={styles.rowStage}
        style={{ "--night": night && `url(${night.src})` } as CSSProperties}
      >
        <span className={styles.rowDay} aria-hidden>
          <span>{weekday.slice(0, 3)}</span> <b>{Number(day.day.slice(8))}</b>
        </span>
        {placed.items.map((item) => {
          const { key, plan, stand, left, at, width, half, figures, isNamed } =
            item;
          const worn = plan ? plan.changes : [key];
          const isOver = plan !== null && whenIs(plan, now) === "over";
          return (
            <div
              key={key}
              data-over={isOver || undefined}
              data-half={half ?? undefined}
              data-plan={plan?.key}
              className={styles.item}
            >
              {plan &&
                (isWide ? (
                  <OpenPlan
                    id={plan.id}
                    label={sayPlan(plan)}
                    className={`${styles.rowBar} ${plan.status === "idea" ? styles.maybe : ""}`}
                    style={{ left: at, width }}
                  >
                    <PlanMark
                      plan={plan}
                      isAlone={half !== null}
                      className={styles.rowMark}
                    />
                    {isNamed && (
                      <span className={styles.title}>
                        {half === null && <PlanGoers plan={plan} />}
                        {plan.short}
                      </span>
                    )}
                  </OpenPlan>
                ) : (
                  <span
                    data-ride={plan.picture.isRide || undefined}
                    className={`${styles.building} ${plan.status === "idea" ? styles.maybe : ""}`}
                    style={{ left: at, width }}
                    aria-hidden
                  >
                    <Image src={plan.picture.image} alt="" unoptimized />
                  </span>
                ))}
              {/* On a phone all of a row leads to its day, whoever stands on
                  it too: they are too small there to be a place of their own. */}
              {worn.length > 0 &&
                (!isWide ? (
                  <span
                    className={`${styles.rowStands} pointer-events-none`}
                    style={{ left }}
                  >
                    <Stands outfits={worn} className={styles.rowFigure} />
                  </span>
                ) : plan ? (
                  <OpenPlan
                    id={plan.id}
                    isExtra
                    className={styles.rowStands}
                    style={{ left }}
                  >
                    <Stands outfits={worn} className={styles.rowFigure} />
                  </OpenPlan>
                ) : (
                  stand && (
                    <Link
                      href={routes.outfit(spaceKey, trip.id, key)}
                      aria-label={stand.name}
                      className={styles.rowStands}
                      style={{ left }}
                    >
                      <Stands outfits={worn} className={styles.rowFigure} />
                    </Link>
                  )
                ))}
              {plan?.isBare && (
                <MissingLook
                  plan={plan}
                  isUrgent={isUrgent(day.day)}
                  isPicture={!isWide}
                  className={styles.rowStands}
                  style={{ left: left + (figures - 1) * 19 }}
                />
              )}
            </div>
          );
        })}
        {placed.folded && (
          <span className={styles.rowMore} style={{ left: placed.folded.left }}>
            +{placed.folded.plans.length}
          </span>
        )}
        {isEmpty && (
          <button
            type="button"
            className={styles.rowAdd}
            style={{ left: addLeft, width: addWidth }}
            aria-label={`Add a plan on ${weekday}, ${formatMonthDay(day.day)}`}
            onClick={() => addAt(day.day, 12 * 60)}
          >
            <Plus aria-hidden />
            {isPhone && "Plan"}
          </button>
        )}
        {sign !== null && (
          <span
            className={`${styles.sign} ${styles.rowSign}`}
            style={{ left: sign }}
          >
            {place?.name}
          </span>
        )}
        {isWide && day.high !== null && (
          <span className={styles.rowHigh}>{day.high}°</span>
        )}
        {day.isStayMissing ? (
          <MissingStay day={day} facts={facts} className={styles.rowBed} />
        ) : (
          day.tonight && (
            <span className={styles.tonight} aria-hidden>
              <Image src={day.tonight.picture.image} alt="" unoptimized />
              {day.tonight.picture.lights && (
                <Image src={day.tonight.picture.lights} alt="" unoptimized />
              )}
            </span>
          )
        )}
      </div>
      <div className={styles.rowRoad} />
      {isPhone && (
        <p className={styles.rowNames} aria-hidden>
          {names ? (
            <span>
              {names}
              {more > 0 && <small> +{more}</small>}
            </span>
          ) : (
            <span className={styles.nothing}>Nothing planned</span>
          )}
          {day.high !== null && <small>{day.high}°</small>}
        </p>
      )}
    </li>
  );
}
