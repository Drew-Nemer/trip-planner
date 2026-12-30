"use client";

import Image from "next/image";
import type { CSSProperties, PointerEvent } from "react";
import { MOST_STANDING } from "@/features/day-list/row-style";
import { Stands } from "@/features/day-list/stands";
import { useLooks } from "@/features/outfits/pick-look/looks-here";
import { OpenPlan } from "@/features/plan-panel/panel-host";
import { Face } from "@/features/spaces/face";
import { Goers } from "@/features/who-goes/faces";
import { goesTo, saidGoers } from "@/features/who-goes/who-goes";
import { cn } from "@/lib/utils";
import styles from "./calendar.module.css";
import type { CalendarPlan } from "./calendar-plan";
import {
  clockWays,
  cutWords,
  fitHalf,
  fitMoment,
  fitPlan,
  partWays,
} from "./fitting";
import { isEvening } from "./hours";
import { MissingLook } from "./missing";
import { isAnyTime, type PlacedLine, type PlacedPlan } from "./placing";
import { sayPlan } from "./say-plan";

/** The same measures as in the styles, for what is worked out here. */
const SIZES = {
  phone: {
    pad: 5,
    between: 4,
    mark: 29,
    beside: 31,
    name: 12.5,
    time: 15,
    room: 28,
    figure: 62,
    halfName: 12.5,
    halfRoom: 22,
    halfFigure: 54,
  },
  wide: {
    pad: 8,
    between: 6,
    mark: 33,
    beside: 38,
    name: 13.5,
    time: 16,
    room: 36,
    figure: 78,
    halfName: 12.5,
    halfRoom: 26,
    halfFigure: 62,
  },
};
/** Only one person fits in a column narrower than this. */
const FOR_TWO = 84;
/** In a plan narrower than this the name needs its edges too. */
const NARROW = { below: 90, pad: 2 };
/** Lines that would touch the edges of a low plan stand closer together. */
const FULL = { air: 4, leading: 1.1 };

/** The building, or the face of the only one who goes. */
export function PlanMark({
  plan,
  isAlone,
  className,
}: {
  plan: CalendarPlan;
  /** Two things happen at once, so who goes says more than what it is. */
  isAlone: boolean;
  className: string;
}) {
  const { people } = useLooks();
  const goer =
    isAlone && plan.goers?.length === 1
      ? people.find(({ id }) => id === plan.goers?.[0])
      : undefined;
  return goer ? (
    <Face person={goer} className={`${className} ${styles.face}`} />
  ) : (
    <Image
      src={plan.picture.image}
      alt=""
      draggable={false}
      unoptimized
      className={className}
    />
  );
}

/** The faces of those who go, before a plan's name, if not everyone does. */
export function PlanGoers({ plan }: { plan: CalendarPlan }) {
  const { people } = useLooks();
  return (
    <Goers
      plan={{ ...plan, goers: plan.said }}
      people={people}
      size="size-4"
      className="mr-1"
    />
  );
}

/** When a plan is, as it can be written on it. */
const waysToSay = ({ start, part, short }: CalendarPlan) =>
  start === null ? partWays(part, short) : clockWays(start);

/** One plan among the hours, as tall as it lasts, with her in its look. */
export function PlanBlock({
  placed,
  at,
  column,
  isPhone,
  isNow,
  isOver,
  isHeld,
  isUrgent,
  onPointerDown,
}: {
  placed: PlacedPlan;
  /** Which column it stands in. */
  at: number;
  /** How wide the columns are. */
  column: number;
  isPhone: boolean;
  isNow: boolean;
  isOver: boolean;
  isHeld: boolean;
  isUrgent: boolean;
  onPointerDown: (event: PointerEvent<HTMLElement>, plan: CalendarPlan) => void;
}) {
  const { plan, top, height, half, isShaded, headroom } = placed;
  const { people } = useLooks();
  const said = saidGoers(people)({ ...plan, goers: plan.said });
  const faces = people.filter(({ id }) => goesTo(said, id)).length;
  const sizes = isPhone ? SIZES.phone : SIZES.wide;
  const changes = column < FOR_TWO ? plan.changes.slice(0, 1) : plan.changes;
  const figures = Math.min(changes.length + Number(plan.isBare), MOST_STANDING);
  const across = column - sizes.between;
  const width = half === null ? across : across / 2 - 1;
  const pad = half !== null && width < NARROW.below ? NARROW.pad : sizes.pad;
  const clocks = waysToSay(plan);
  const fitted =
    half === null
      ? fitPlan(plan.short, {
          width: width - 2 * pad,
          lead: faces < people.length ? 8 + faces * 12 : 0,
          ...{ height, figures, isShaded, clocks, sizes },
        })
      : fitHalf(plan.short, {
          width: width - 2 * pad,
          isMissing: plan.isBare && isUrgent,
          ...{ height, figures, isShaded, clocks, sizes },
        });
  const { name, mark, room, time, hasFigure } = fitted;
  const over = time?.isAbove ? sizes.time : 0;
  // A finger that carries a plan by its figure loses hold of it when the figure
  // leaves the page, so there it is only out of sight.
  const stands = cn(styles.stands, !hasFigure && "invisible");
  return (
    <div
      data-plan={plan.key}
      data-half={half ?? undefined}
      data-under={mark === "above" || half !== null || undefined}
      data-maybe={plan.status === "idea" || undefined}
      data-now={isNow || undefined}
      data-over={isOver || undefined}
      data-held={isHeld || undefined}
      data-moves={plan.moves || undefined}
      data-any-time={isAnyTime(plan) || undefined}
      data-tight={name.isTight || undefined}
      className={styles.plan}
      style={
        {
          "--at": at,
          "--pad": `${pad}px`,
          "--room": room > 0 ? `${room}px` : undefined,
          "--name": `${name.size}px`,
          "--lines": name.lines,
          "--leading":
            name.height + over > height - FULL.air ? FULL.leading : undefined,
          "--figure":
            half !== null
              ? `${sizes.halfFigure}px`
              : headroom < sizes.figure
                ? `${headroom}px`
                : undefined,
          top,
          height,
        } as CSSProperties
      }
      onPointerDown={(event) => onPointerDown(event, plan)}
    >
      <OpenPlan id={plan.id} label={sayPlan(plan)} className={styles.bar}>
        {mark && (
          <PlanMark
            plan={plan}
            isAlone={half !== null}
            className={styles.mark}
          />
        )}
        <span className={styles.name}>
          {time?.isAbove && <span className={styles.time}>{time.words}</span>}
          <span className={styles.title}>
            {time && !time.isAbove && (
              <>
                <span className={styles.clock}>{time.words}</span>{" "}
              </>
            )}
            {half === null && <PlanGoers plan={plan} />}
            {name.isCut ? cutWords(plan.short, name) : plan.short}
          </span>
        </span>
      </OpenPlan>
      {(hasFigure || isHeld) && plan.changes.length > 0 && (
        <OpenPlan id={plan.id} isExtra className={stands}>
          <Stands outfits={changes} className={styles.figure} />
        </OpenPlan>
      )}
      {(hasFigure || isHeld) && plan.isBare && (
        <MissingLook plan={plan} isUrgent={isUrgent} className={stands} />
      )}
    </div>
  );
}

/** What a moment's picture and the gaps beside it take of its line. */
const MOMENT_MARK = 36;

/** A moment is a line on the sky: getting up, checking out. */
export function MomentLine({
  placed: { plan, top, isShaded },
  at,
  column,
  isPhone,
  isOver,
}: {
  placed: PlacedLine;
  at: number;
  /** How wide the columns are. */
  column: number;
  isPhone: boolean;
  isOver: boolean;
}) {
  const { room } = isPhone ? SIZES.phone : SIZES.wide;
  const clock = fitMoment(plan.short, {
    width: column - MOMENT_MARK - (isShaded ? room : 0),
    clocks: waysToSay(plan),
  });
  return (
    <div
      data-plan={plan.key}
      data-over={isOver || undefined}
      data-evening={(plan.start !== null && isEvening(plan.start)) || undefined}
      className={styles.moment}
      style={{ "--at": at, top } as CSSProperties}
    >
      <OpenPlan id={plan.id} label={sayPlan(plan)}>
        <Image src={plan.picture.image} alt="" unoptimized draggable={false} />
        <span>
          {clock && (
            <>
              <span className={styles.clock}>{clock}</span>{" "}
            </>
          )}
          {plan.short}
        </span>
      </OpenPlan>
    </div>
  );
}
