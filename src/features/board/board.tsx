"use client";

import { ChevronRight, Pause, Play, Plus } from "lucide-react";
import Link from "next/link";
import {
  type ComponentProps,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Hanger, PLAN_ICONS, PLAN_TINTS } from "@/components/icons";
import { frost, StopCard } from "@/components/kit/day";
import { useReducedMotion } from "@/components/kit/motion/use-reduced-motion";
import { Sheet } from "@/components/sheet";
import { useNow } from "@/components/use-now";
import { AddPlanPanel } from "@/features/itinerary/add-plan-panel";
import { OutfitFigure } from "@/features/outfits/outfit-figure";
import { sceneFiles } from "@/features/pictures/scene-files";
import type { Scene } from "@/features/pictures/scenery";
import { useOpenPlan } from "@/features/plan-panel/panel-host";
import type { Figure } from "@/features/spaces/avatar";
import type { Stamp } from "@/lib/clock";
import { daysBetween, formatMonthDay, formatWeekday } from "@/lib/dates";
import { cn } from "@/lib/utils";
import styles from "./board.module.css";
import { Ground, groundUnder } from "./ground";
import { layOut, pictureHeight, pointAt, WIDE } from "./land";
import { Planks } from "./planks";
import { CHECK_OUT, sceneOf } from "./scene-pictures";
import {
  clock,
  isOver,
  type Look,
  leftToPack,
  type Stop,
  stopNow,
  wearingAt,
} from "./stops";
import { type Step, walk } from "./walk";

/** How long she stays at each stop while the whole trip plays. */
const PAUSE_MS = 900;
const SERVER_WIDTH = 390;

/** The card on a day with no plans is not a stop, so it has a name of its own. */
const emptyId = (day: string) => `add-${day}`;

const useBrowserLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

function onResize(change: () => void) {
  window.addEventListener("resize", change);
  return () => window.removeEventListener("resize", change);
}

/** The width to lay out for. The server draws for a phone. */
function useWidth() {
  return useSyncExternalStore(
    onResize,
    () => document.documentElement.clientWidth,
    () => null,
  );
}

/**
 * The whole trip as a path through its landscape. Every plan is a picture
 * card, and she stands on the path, dressed for the stop she is at. A tap on
 * a card walks her there and a second one opens it; the row above the bar
 * does the same for whoever would rather not find the card again.
 */
export function Board({
  days,
  looks,
  who,
  scene,
  nowOnServer,
  adding,
  dayHrefs,
}: {
  days: { day: string; stops: Stop[] }[];
  looks: Record<string, Look>;
  who: { name: string | null; figure: Figure | undefined };
  scene: Scene;
  nowOnServer: Stamp | null;
  adding: Omit<ComponentProps<typeof AddPlanPanel>, "openOn">;
  /** Each day's own page. */
  dayHrefs: Record<string, string>;
}) {
  const measured = useWidth();
  const width = measured ?? SERVER_WIDTH;
  const board = useMemo(
    () =>
      layOut(
        days.map(({ day, stops }) => ({
          day,
          stops: stops.length ? stops.map(({ id }) => id) : [emptyId(day)],
        })),
        width,
      ),
    [days, width],
  );
  const stops = useMemo(() => days.flatMap(({ stops }) => stops), [days]);
  const cards = useMemo(
    () => new Map(board.days.flatMap((day) => day.cards.map((c) => [c.id, c]))),
    [board],
  );

  const now = useNow(nowOnServer);
  const calm = useReducedMotion();
  const openPlan = useOpenPlan();
  const current = stopNow(stops, now);

  const [chosenId, setChosenId] = useState<string | null>(null);
  // Somebody else may just have deleted the stop she was at.
  const chosen =
    stops.find((stop) => stop.id === chosenId) ?? current ?? stops[0] ?? null;
  const [playing, setPlaying] = useState(false);
  // She changes when she gets there, not when she sets out.
  const [arrivedId, setArrivedId] = useState<string | null>(null);
  const dressedFor =
    stops.find((stop) => stop.id === arrivedId) ?? chosen ?? null;
  const wornId = dressedFor && wearingAt(stops, dressedFor.id);
  const worn = wornId ? looks[wornId] : undefined;

  const marker = useRef<HTMLDivElement>(null);
  const figure = useRef<HTMLDivElement>(null);
  const land = useRef<HTMLDivElement>(null);
  /** How far along the path she is. */
  const at = useRef<number | null>(null);
  const stopWalking = useRef<(() => void) | null>(null);

  const drawStep = useCallback(({ point, hop, lean }: Step) => {
    at.current = point.at;
    if (marker.current) {
      marker.current.style.transform = `translate3d(${point.x}px, ${point.y}px, 0)`;
    }
    if (figure.current) {
      figure.current.style.transform = `translate(-50%, ${-hop}px) rotate(${lean}deg)`;
    }
    for (const plank of land.current?.querySelectorAll<SVGGElement>(
      "[data-at]",
    ) ?? []) {
      const behind = Number(plank.dataset.at) <= point.at;
      if (behind !== "behind" in plank.dataset) {
        if (behind) plank.dataset.behind = "";
        else delete plank.dataset.behind;
      }
    }
  }, []);

  const standOn = useCallback(
    (distance: number) =>
      drawStep({ point: pointAt(board.path, distance), hop: 0, lean: 0 }),
    [board, drawStep],
  );

  // Puts her at her stop whenever the board is laid out anew.
  const standing = chosen?.id;
  const card = standing ? cards.get(standing) : undefined;
  const settled = useRef<typeof board | null>(null);
  useBrowserLayoutEffect(() => {
    if (settled.current === board) return;
    settled.current = board;
    stopWalking.current?.();
    standOn(card?.stand.at ?? 0);
  }, [board, card, standOn]);

  // During the trip the page opens on today.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || measured === null) return;
    opened.current = true;
    const there = current && cards.get(current.id);
    if (there) window.scrollTo({ top: topFor(there.stand.y) });
  }, [measured, current, cards]);

  // A hand on the page ends the following, and she walks on by herself.
  const following = useRef(false);
  useEffect(() => {
    const letGo = () => {
      following.current = false;
    };
    window.addEventListener("wheel", letGo, { passive: true });
    window.addEventListener("touchmove", letGo, { passive: true });
    return () => {
      window.removeEventListener("wheel", letGo);
      window.removeEventListener("touchmove", letGo);
      stopWalking.current?.();
    };
  }, []);

  const goTo = useCallback(
    (id: string, then?: () => void) => {
      const target = cards.get(id);
      if (!target) return;
      stopWalking.current?.();
      setChosenId(id);
      const goal = topFor(target.stand.y);
      const from = at.current ?? 0;
      const arrived = () => {
        stopWalking.current = null;
        setArrivedId(id);
        then?.();
      };
      if (calm || Math.abs(target.stand.at - from) < 2) {
        standOn(target.stand.at);
        window.scrollTo({ top: goal, behavior: calm ? "instant" : "smooth" });
        arrived();
        return;
      }
      const start = window.scrollY;
      following.current = true;
      stopWalking.current = walk(
        board.path,
        from,
        target.stand.at,
        (step, part) => {
          drawStep(step);
          if (following.current) {
            window.scrollTo({
              top: start + (goal - start) * part,
              behavior: "instant",
            });
          }
        },
        arrived,
      );
    },
    [board, calm, cards, drawStep, standOn],
  );

  // Playing walks to the next stop, waits, and walks on.
  const waiting = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pause = useCallback(() => {
    if (waiting.current) clearTimeout(waiting.current);
    waiting.current = null;
    setPlaying(false);
  }, []);
  useEffect(() => pause, [pause]);

  const play = () => {
    if (playing) {
      pause();
      return;
    }
    const last = stops.length - 1;
    const place = stops.findIndex((stop) => stop.id === chosen?.id);
    const visit = (next: number) => {
      goTo(stops[next].id, () => {
        if (next === last) pause();
        else waiting.current = setTimeout(() => visit(next + 1), PAUSE_MS);
      });
    };
    setPlaying(true);
    visit(place >= last ? 0 : place + 1);
  };

  const tap = (stop: Stop) => {
    pause();
    if (stop.id === chosen?.id) openPlan(stop.plan.id);
    else goTo(stop.id);
  };

  const { sizes } = board;
  const files = sceneFiles(scene);
  const today = now?.today;
  const onTrip = Boolean(
    today &&
      days.length &&
      days[0].day <= today &&
      today <= days[days.length - 1].day,
  );

  return (
    <div
      ref={land}
      className={cn(styles.board, "relative overflow-hidden")}
      data-unmeasured={measured === null ? "" : undefined}
      style={{ height: board.height, background: groundUnder(scene) }}
    >
      <picture>
        <source media={`(min-width: ${WIDE}px)`} srcSet={files.computer} />
        <img
          src={files.phone}
          alt=""
          aria-hidden
          draggable={false}
          fetchPriority="high"
          className="pointer-events-none absolute left-0 w-full object-cover object-top select-none"
          style={{ top: -sizes.lift, height: pictureHeight(width) }}
        />
      </picture>
      <Ground board={board} scene={scene} />
      <Planks board={board} />

      {board.days.map(({ day, heading, cards: places }, index) => (
        <section key={day} aria-labelledby={`board-${day}`}>
          <h2
            id={`board-${day}`}
            className="absolute"
            style={{ left: heading.x, top: heading.y }}
          >
            <Link
              href={dayHrefs[day]}
              className="flex min-h-11 items-baseline gap-1.5 font-display text-[1.75rem] leading-11 text-foreground sm:text-4xl"
            >
              {formatWeekday(day)}
              <span className="font-sans text-sm font-semibold">
                {formatMonthDay(day)}
              </span>
              <ChevronRight className="size-4 self-center" aria-hidden />
            </Link>
          </h2>
          {places.map(({ id, x, y }) => {
            const stop = days[index].stops.find((one) => one.id === id);
            const spot = {
              left: x - sizes.cardWidth / 2,
              top: y - sizes.cardHeight / 2,
              width: sizes.cardWidth,
            };
            return (
              <div
                key={id}
                className="absolute"
                style={spot}
                data-open-plan={stop?.plan.id}
              >
                {stop ? (
                  <Card
                    stop={stop}
                    width={sizes.cardWidth}
                    chosen={stop.id === chosen?.id}
                    done={isOver(stop, now)}
                    toPack={leftToPack(
                      stop.outfit ? looks[stop.outfit] : undefined,
                      today ? daysBetween(today, stop.day) : null,
                    )}
                    onTap={() => tap(stop)}
                  />
                ) : (
                  <Sheet
                    title="Add a plan"
                    triggerLabel={`Add a plan on ${formatWeekday(day)}`}
                    triggerClassName={styles.empty}
                    trigger={
                      <>
                        <Plus className="size-6" aria-hidden />
                        <span>Add a plan</span>
                      </>
                    }
                  >
                    <AddPlanPanel {...adding} openOn={day} />
                  </Sheet>
                )}
              </div>
            );
          })}
        </section>
      ))}

      {chosen && (
        <div
          ref={marker}
          className="pointer-events-none absolute top-0 left-0 z-10"
        >
          <span aria-hidden className={styles.shadow} />
          <div
            ref={figure}
            className={styles.figure}
            style={{ height: sizes.figure }}
          >
            <OutfitFigure
              pieces={worn?.pieces ?? []}
              styling={worn?.styling}
              figure={who.figure}
              label={`${who.name ?? "You"} at ${dressedFor?.name}${worn ? `, wearing ${worn.name}` : ""}`}
            />
          </div>
          {onTrip && now && dressedFor?.id === current?.id && (
            <span className={styles.now}>Now {clock(toTime(now.minutes))}</span>
          )}
        </div>
      )}

      {chosen && (
        <section
          aria-label="The stop she is at"
          className={cn(
            frost("bar"),
            "fixed inset-x-2.5 z-20 mx-auto flex max-w-md items-center gap-1 rounded-[1.25rem] p-1.5",
          )}
          style={{ bottom: "calc(var(--frame-bottom) + 0.5rem)" }}
        >
          <button
            type="button"
            onClick={play}
            aria-label={playing ? "Stop walking" : "Walk through the trip"}
            className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-2xl hover:bg-white/60"
          >
            {playing ? (
              <Pause className="size-5 fill-current" aria-hidden />
            ) : (
              <Play className="size-5 fill-current" aria-hidden />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              pause();
              openPlan(chosen.plan.id);
            }}
            className="min-h-11 min-w-0 flex-1 cursor-pointer rounded-2xl px-2 text-left hover:bg-white/60"
          >
            <span className="as-typed block truncate text-[15px] leading-5 font-bold">
              {chosen.name}
            </span>
            <span className="block truncate text-xs leading-4 font-medium text-muted-foreground">
              {formatWeekday(chosen.day)}
              {chosen.time && `, ${clock(chosen.time)}`}
              {worn && `, in ${worn.name}`}
            </span>
          </button>
          <Link
            href={dayHrefs[chosen.day]}
            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-2xl bg-white/70 px-3 text-sm font-bold hover:bg-white"
          >
            <Hanger className="size-4.5" aria-hidden />
            Dress
          </Link>
        </section>
      )}
      <p className="sr-only" aria-live="polite">
        {arrivedId && dressedFor && `At ${dressedFor.name}`}
      </p>
    </div>
  );
}

function Card({
  stop,
  width,
  chosen,
  done,
  toPack,
  onTap,
}: {
  stop: Stop;
  width: number;
  chosen: boolean;
  done: boolean;
  toPack: number;
  onTap: () => void;
}) {
  const { plan } = stop;
  return (
    <StopCard
      name={stop.name}
      time={stop.time ? clock(stop.time) : undefined}
      scene={stop.checkOut ? CHECK_OUT : sceneOf(plan)}
      icon={PLAN_ICONS[plan.category]}
      tint={PLAN_TINTS[plan.category]}
      maybe={plan.status === "idea"}
      done={done}
      toPack={toPack}
      open={chosen}
      onClick={onTap}
      style={{ "--w": `${width}px` } as React.CSSProperties}
    />
  );
}

/** Where to scroll so that she stands a little below the middle. */
function topFor(y: number): number {
  return Math.max(0, y - window.innerHeight * 0.6);
}

function toTime(minutes: number): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}
