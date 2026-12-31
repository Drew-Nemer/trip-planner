"use client";

import {
  type ComponentProps,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { useSwipeSections } from "@/components/kit/motion";
import { useNow } from "@/components/use-now";
import { isAtEnd, shownPart } from "@/features/navigation/shown-part";
import { besideDay, TitleStrip } from "@/features/navigation/title-strip";
import { keepPlace } from "@/features/navigation/trip-place";
import { useAskedDay } from "@/features/offline/asked-day";
import type { Stamp } from "@/lib/clock";
import { formatMonthDay, formatWeekday } from "@/lib/dates";
import { heightBefore, keepHeight } from "./came-back";

type Strip = ComponentProps<typeof TitleStrip>;

const sectionOf = (day: string) => shownPart(`day-${day}`);

/** How far below the strip a day's name counts as being read, in pixels. */
const LINE_PX = 160;

type ListedDay = { day: string; high: number | null };

/** The day whose name was last to pass the line, or nothing above the first. */
const dayAtLine = (days: ListedDay[]) =>
  isAtEnd()
    ? days.at(-1)?.day
    : days.findLast(
        ({ day }) =>
          (sectionOf(day)?.getBoundingClientRect().top ?? Infinity) <= LINE_PX,
      )?.day;

/**
 * The strip above the day list. It names the day being read, changes as the
 * list is scrolled, and goes to the day before or after with a tap, or with a
 * swipe across the days.
 */
export function DayStrip({
  menu,
  zoom,
  days,
  openOn: saidOn,
  nowOnServer,
  tools,
  add,
}: {
  menu: Strip["menu"];
  zoom: NonNullable<Strip["zoom"]>;
  /** The days on the page, in order. */
  days: ListedDay[];
  /** The day in the address, if any. */
  openOn: string | undefined;
  nowOnServer: Stamp | null;
  tools: ReactNode;
  add: ReactNode;
}) {
  const today = useNow(nowOnServer)?.today;
  const openOn = useAskedDay(saidOn);
  // Until the page has been scrolled, it is on the day it opened on.
  const [read, setRead] = useState<string>();
  const at = Math.max(
    0,
    days.findIndex(({ day }) => day === (read ?? openOn ?? today)),
  );
  const { day, high } = days[at];
  const tripId = zoom.trip.id;
  // The day in the title is the one a plus adds to, also before any scrolling.
  useEffect(() => keepPlace(tripId, { day }), [tripId, day]);

  useEffect(() => keepHeight(tripId), [tripId]);
  const height = useOpenOn(tripId, openOn, today, (isOpenedDay) =>
    setRead(isOpenedDay ? undefined : dayAtLine(days)),
  );
  useEffect(() => {
    let frame = 0;
    const look = () => {
      frame = 0;
      // Where the page was put says nothing new: the last days of a trip can
      // lie too low to ever reach the line.
      if (window.scrollY === height.current) return;
      height.current = window.scrollY;
      const passed = dayAtLine(days);
      if (passed) setRead(passed);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(look);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [days, height]);

  const next = (which: "before" | "after") => {
    const beside = days[which === "before" ? at - 1 : at + 1]?.day;
    return (
      beside && {
        ...besideDay(which, beside),
        onPick: () => sectionOf(beside)?.scrollIntoView(),
      }
    );
  };
  useSwipeSections(() => days.flatMap(({ day }) => sectionOf(day) ?? []), at);
  const date = day === today ? "Today" : formatMonthDay(day);
  return (
    <TitleStrip
      menu={menu}
      title={<DayName day={day} />}
      letters={formatWeekday(day).length}
      scrolls
      turn={{
        before: next("before") || undefined,
        after: next("after") || undefined,
      }}
      below={
        <span className="as-typed min-w-0 truncate">
          {date}
          {high !== null && `, ${high}°`}
        </span>
      }
      tools={tools}
      zoom={zoom}
      add={add}
    />
  );
}

/** "Wednesday" whole beside the switch and the arrows, or else "Wed". */
function DayName({ day }: { day: string }) {
  const name = formatWeekday(day);
  return (
    <>
      <span className="max-[429px]:text-xl max-[389px]:hidden">{name}</span>
      <span className="min-[390px]:hidden">{name.slice(0, 3)}</span>
    </>
  );
}

/**
 * Brings a day up when the page opens: the one asked for, or else today,
 * with the line of now in view. A page come back to is put where it was. It
 * gives back how far down that is.
 */
function useOpenOn(
  tripId: string,
  day: string | undefined,
  today: string | undefined,
  /** Told whether that day was brought up, or the page lay lower already. */
  onOpen: (isOpenedDay: boolean) => void,
) {
  const opened = useRef<{ day?: string }>(undefined);
  const height = useRef(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: midnight passing must not move the page
  useEffect(() => {
    // After the browser and the router have put the page where they want it.
    const frame = requestAnimationFrame(() => {
      const before = opened.current;
      opened.current = { day };
      const lower = before ? 0 : heightBefore(tripId);
      if (lower > 0) window.scrollTo({ top: lower, behavior: "instant" });
      if (before && before.day === day) {
        window.scrollTo({ top: height.current, behavior: "instant" });
        return;
      }
      if (!before && (window.scrollY > 0 || window.location.hash)) {
        onOpen(false);
        return;
      }
      const line = day === undefined || day === today ? shownPart("now") : null;
      if (line) line.scrollIntoView({ block: "center", behavior: "instant" });
      else if (day ?? today) {
        sectionOf(day ?? today ?? "")?.scrollIntoView({ behavior: "instant" });
      }
      height.current = window.scrollY;
      onOpen(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [tripId, day]);
  return height;
}
