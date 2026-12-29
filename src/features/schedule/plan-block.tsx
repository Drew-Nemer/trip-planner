"use client";

import Image from "next/image";
import type { CSSProperties, PointerEvent } from "react";
import { MOST_STANDING } from "@/features/day-list/row-style";
import { Stands } from "@/features/day-list/stands";
import { useLooks } from "@/features/outfits/pick-look/looks-here";
import { ToLook } from "@/features/outfits/to-look";
import { OpenPlan } from "@/features/plan-panel/panel-host";
import { Face } from "@/features/spaces/who-picker";
import { Goers } from "@/features/who-goes/faces";
import { goesTo, saidGoers } from "@/features/who-goes/who-goes";
import styles from "./calendar.module.css";
import type { CalendarPlan } from "./calendar-plan";
import { fitName } from "./fitting";
import { clockWithHalf, isEvening } from "./hours";
import { MissingLook } from "./missing";
import type { PlacedPlan } from "./placing";

/** The same measures as in the styles, for what is worked out here. */
const SIZES = {
  // A plan shorter than `under` has its name beside its picture, not under it.
  phone: {
    under: 56,
    pad: 5,
    between: 4,
    beside: 31,
    name: 12.5,
    room: 28,
    figure: 62,
    halfFigure: 54,
  },
  wide: {
    under: 60,
    pad: 8,
    between: 6,
    beside: 38,
    name: 13.5,
    room: 36,
    figure: 78,
    halfFigure: 62,
  },
};
/** How much further to the left a second person stands. */
const NEXT_PERSON = 15;
/** Only one person fits in a column narrower than this. */
const FOR_TWO = 84;
/** From here on there is room for the time it starts, under the name. */
const WITH_TIME = { short: 74, long: 92 };
/** How far down the picture, two lines of name and the time reach. */
const WORDS = 70;
/** How far down two lines of name reach without a picture. */
const NAME_ONLY = 36;

/** What a plan is, for whoever has it read out. */
export function sayPlan({ title, start, end, hasEnd, status }: CalendarPlan) {
  const when =
    start === null
      ? "any time"
      : hasEnd && end !== null
        ? `${clockWithHalf(start)} to ${clockWithHalf(end)}`
        : clockWithHalf(start);
  return [title, when, status === "idea" && "maybe"].filter(Boolean).join(", ");
}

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
  const { plan, top, height, half, isShaded } = placed;
  const { people } = useLooks();
  const said = saidGoers(people)({ ...plan, goers: plan.said });
  const faces = people.filter(({ id }) => goesTo(said, id)).length;
  const sizes = isPhone ? SIZES.phone : SIZES.wide;
  const isUnder = height >= sizes.under;
  const changes = column < FOR_TWO ? plan.changes.slice(0, 1) : plan.changes;
  const figures = Math.min(changes.length + Number(plan.isBare), MOST_STANDING);
  // Beside another plan she stands in for the face of the one who goes.
  const isHerself = half !== null && changes.length > 0;
  // In a tall plan the words end above her head.
  const isClear = isHerself
    ? height >= NAME_ONLY + sizes.halfFigure
    : isUnder && height >= WORDS + sizes.figure;
  const room =
    !isClear && (figures > 0 || isShaded)
      ? (half === null ? sizes.room : 22) +
        (Math.max(figures, 1) - 1) * NEXT_PERSON
      : 0;
  const width =
    (half === null
      ? column - sizes.between
      : (column - sizes.between) / 2 - 1) - sizes.pad;
  const name = fitName(plan.short, {
    width: width - Math.max(room, sizes.pad),
    beside: isUnder || half !== null ? 0 : sizes.beside,
    size: half === null ? sizes.name : 12.5,
    lead: half === null && faces < people.length ? 8 + faces * 12 : 0,
  });
  const isTimed =
    half === null &&
    height >= (name.isShort ? WITH_TIME.short : WITH_TIME.long);
  return (
    <div
      data-plan={plan.key}
      data-half={half ?? undefined}
      data-under={isUnder || undefined}
      data-maybe={plan.status === "idea" || undefined}
      data-now={isNow || undefined}
      data-over={isOver || undefined}
      data-held={isHeld || undefined}
      data-moves={plan.moves || undefined}
      data-cut={name.isCut || undefined}
      data-any-time={plan.start === null || undefined}
      className={styles.plan}
      style={
        {
          "--at": at,
          "--room": room > 0 ? `${room}px` : undefined,
          "--name": `${name.size}px`,
          "--figure": half === null ? undefined : `${sizes.halfFigure}px`,
          top,
          height,
        } as CSSProperties
      }
      onPointerDown={(event) => onPointerDown(event, plan)}
    >
      <OpenPlan id={plan.id} label={sayPlan(plan)} className={styles.bar}>
        {!isHerself && (isUnder || (half === null && name.withMark)) && (
          <PlanMark
            plan={plan}
            isAlone={half !== null}
            className={styles.mark}
          />
        )}
        <span className={styles.name}>
          <span className={styles.title}>
            {half === null && <PlanGoers plan={plan} />}
            {plan.short}
          </span>
          {plan.start !== null && isTimed && (
            <span className={styles.time}>{clockWithHalf(plan.start)}</span>
          )}
        </span>
      </OpenPlan>
      {plan.changes.length > 0 && (
        <ToLook
          plan={plan}
          worn={plan.worn}
          label={`See the look for ${plan.short}`}
          className={styles.stands}
        >
          <Stands outfits={changes} className={styles.figure} />
        </ToLook>
      )}
      {plan.isBare && (
        <MissingLook
          plan={plan}
          isUrgent={isUrgent}
          className={styles.stands}
        />
      )}
    </div>
  );
}

/** A moment is a line on the sky: getting up, checking out. */
export function MomentLine({
  plan,
  top,
  at,
  isOver,
}: {
  plan: CalendarPlan;
  top: number;
  at: number;
  isOver: boolean;
}) {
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
        <span>{plan.short}</span>
      </OpenPlan>
    </div>
  );
}
