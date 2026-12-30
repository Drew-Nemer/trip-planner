"use client";

import { Plus } from "lucide-react";
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { PLAN_ICONS, PLAN_TINTS } from "@/components/icons";
import { frost } from "@/components/kit/day";
import { stopLabel } from "@/components/kit/day/labels";
import { Scene } from "@/components/kit/day/stop-card";
import { useReducedMotion } from "@/components/kit/motion/use-reduced-motion";
import { CHECK_IN, CHECK_OUT, sceneOf } from "@/features/board/scene-pictures";
import type { Stop } from "@/features/board/stops";
import { useOwnPhoto } from "@/features/photos/own-photos";
import { useOpenPlan } from "@/features/plan-panel/panel-host";
import { cn } from "@/lib/utils";
import styles from "./day-row.module.css";
import { isBed, isFirm, timeWords } from "./moments";

const useBrowserLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

export type RowStop = {
  stop: Stop;
  over: boolean;
  /** How many pieces of its outfit are not in the bag yet. */
  toPack: number;
};

/** How wide one plan is, which is how far a slide to the next one goes. */
const cellOf = (box: HTMLElement | null) =>
  box?.querySelector("li")?.getBoundingClientRect().width ?? 0;

/** Something they do for sure. Going to bed is no plan. */
const isDecided = ({ stop }: RowStop) => isFirm(stop) && !isBed(stop);

/** So many plans fit beside each other on a phone. */
const FIT = 3;

/**
 * The plans of one day, side by side on one card above the menu. The one that
 * is marked is in front: the page has its name and she is dressed for it.
 * Sliding the row brings another one in front, as the strip under the whole
 * path does, and a tap opens a plan, as it does everywhere. A day with nothing
 * decided begins with a place for a plan.
 *
 * One plan is always one cell of sliding, but the plans only move along when
 * there are more than fit. Otherwise they stand still and the mark moves.
 */
export function DayRow({
  name,
  stops,
  front,
  hasSnow,
  onFront,
  onAdd,
}: {
  /** "Saturday". */
  name: string;
  stops: RowStop[];
  /** Null while nothing is decided. */
  front: string | null;
  hasSnow: boolean;
  onFront: (id: string | null) => void;
  onAdd: () => void;
}) {
  const calm = useReducedMotion();
  const openPlan = useOpenPlan();
  const rail = useRef<HTMLDivElement>(null);
  const [awake, setAwake] = useState(false);
  const slots = stops.some(isDecided) ? stops : [null, ...stops];
  const here = Math.max(
    0,
    slots.findIndex((slot) => (slot?.stop.id ?? null) === front),
  );
  /** The one in front, as far as the page was told. */
  const told = useRef(here);
  /** On its way to the one that was tapped, it passes the others unseen. */
  const aim = useRef<number | null>(null);

  const slideTo = useCallback((index: number, behavior: ScrollBehavior) => {
    const box = rail.current;
    box?.scrollTo({ left: index * cellOf(box), behavior });
  }, []);

  // Before the page wakes up it cannot scroll, so the row is moved instead.
  useBrowserLayoutEffect(() => setAwake(true), []);
  useBrowserLayoutEffect(() => {
    if (awake) slideTo(told.current, "instant");
  }, [awake, slideTo]);
  // Another one came in front by itself: time went on, or the day has changed.
  useBrowserLayoutEffect(() => {
    if (!awake || here === told.current) return;
    told.current = here;
    slideTo(here, "instant");
  }, [awake, here, slideTo]);

  function slid() {
    const box = rail.current;
    const wide = cellOf(box);
    if (!box || !wide) return;
    const at = Math.max(
      0,
      Math.min(slots.length - 1, Math.round(box.scrollLeft / wide)),
    );
    if (aim.current !== null) {
      if (at === aim.current) aim.current = null;
      return;
    }
    if (at === told.current) return;
    told.current = at;
    onFront(slots[at]?.stop.id ?? null);
  }

  function open({ stop }: RowStop, index: number) {
    if (index !== told.current) {
      told.current = index;
      aim.current = index;
      slideTo(index, calm ? "instant" : "smooth");
    }
    onFront(stop.id);
    openPlan(stop.plan.id);
  }

  return (
    <section
      data-row
      // The notice with Undo stands above it, not on the plan's name.
      data-foot="row"
      aria-label={`${name}’s plans`}
      className={cn(frost("bar"), styles.row)}
      style={
        {
          "--many": slots.length,
          // With more to come, a piece of the next one shows.
          "--fit": slots.length > FIT ? FIT + 0.2 : FIT,
          "--here": here,
        } as CSSProperties
      }
    >
      <div
        ref={rail}
        className={styles.rail}
        data-slides={awake && slots.length > 1 ? "" : undefined}
        onScroll={slid}
        onPointerDown={() => {
          aim.current = null;
        }}
      >
        <ul className={styles.plans}>
          {slots.map((slot, index) => (
            <li
              key={slot?.stop.id ?? "add"}
              style={{ "--at": index } as CSSProperties}
            >
              {slot ? (
                <PlanInRow
                  {...slot}
                  isFront={slot.stop.id === front}
                  hasSnow={hasSnow}
                  onOpen={() => open(slot, index)}
                />
              ) : (
                <button
                  type="button"
                  aria-label={`Add a plan on ${name}`}
                  aria-haspopup="dialog"
                  className={styles.plan}
                  onClick={onAdd}
                >
                  <span className={cn(styles.picture, styles.add)}>
                    <Plus aria-hidden />
                  </span>
                  <span className={styles.name}>Add a plan</span>
                </button>
              )}
            </li>
          ))}
        </ul>
        {slots.map((slot, index) => (
          <span
            key={slot?.stop.id ?? "add"}
            aria-hidden
            className={styles.rest}
            style={{ "--at": index } as CSSProperties}
          />
        ))}
      </div>
    </section>
  );
}

/** What it is called here. The page has the full name, once it is in front. */
const nameOf = ({ checkOut, name }: Stop) => (checkOut ? "Check out" : name);

function PlanInRow({
  stop,
  over,
  toPack,
  isFront,
  hasSnow,
  onOpen,
}: RowStop & { isFront: boolean; hasSnow: boolean; onOpen: () => void }) {
  const { plan, checkOut } = stop;
  const photo = useOwnPhoto(plan.id);
  const maybe = plan.status === "idea";
  const isOff = plan.status === "skipped";
  const time = timeWords(stop);
  const left = over || isOff ? 0 : toPack;
  const scene = checkOut
    ? CHECK_OUT
    : plan.category === "lodging" && stop.id === plan.id
      ? CHECK_IN
      : sceneOf(plan, hasSnow);
  return (
    <button
      type="button"
      data-open-plan={plan.id}
      aria-haspopup="dialog"
      aria-current={isFront ? "true" : undefined}
      aria-label={`${isOff ? "Skipped: " : ""}${stopLabel({
        name: stop.name,
        time,
        maybe,
        done: over,
        toPack: left,
      })}`}
      data-maybe={maybe ? "" : undefined}
      data-over={over ? "" : undefined}
      data-off={isOff ? "" : undefined}
      className={styles.plan}
      onClick={onOpen}
    >
      <span className={styles.picture}>
        <Scene
          sources={[photo, scene]}
          icon={PLAN_ICONS[plan.category]}
          tint={PLAN_TINTS[plan.category]}
        />
      </span>
      <span className={styles.time}>{time}</span>
      <span className={cn("as-typed", styles.name)}>
        {nameOf(stop)}
        {maybe && "?"}
      </span>
      {left > 0 && <span className={styles.toPack}>{left} to pack</span>}
    </button>
  );
}
