"use client";

import { useEffect, useRef } from "react";
import { useAskedDay } from "@/features/offline/asked-day";
import { isAtEnd, isShown, shownPart } from "./shown-part";
import { keepPlace, keptIn } from "./trip-place";

/** Where a day counts as the one being read: just under the title strip. */
const LINE_PX = 160;

/**
 * The days now at the reading line: several where they stand side by side.
 * At the end of the page it is the last ones, which may never get that far.
 */
function daysAtLine(): string[] {
  const line = isAtEnd() ? Infinity : LINE_PX;
  const passed = [...document.querySelectorAll('[id^="day-"]')]
    .filter(isShown)
    .map((part) => ({
      day: part.id.slice("day-".length),
      top: Math.round(part.getBoundingClientRect().top),
    }))
    .filter(({ top }) => top <= line);
  const nearest = Math.max(...passed.map(({ top }) => top));
  return passed.filter(({ top }) => top === nearest).map(({ day }) => day);
}

/** Nothing of it is under the title strip or the menu: its margins say so. */
function isWhole(part: Element): boolean {
  const { top, bottom } = part.getBoundingClientRect();
  const { scrollMarginTop, scrollMarginBottom } = getComputedStyle(part);
  return (
    top >= Number.parseFloat(scrollMarginTop) &&
    bottom <= window.innerHeight - Number.parseFloat(scrollMarginBottom)
  );
}

/**
 * How far down each address was when it was left. A page that is drawn afresh
 * on the way back, like the shelves after a look was on the stage, has no
 * other way to know.
 */
const leftAt = new Map<string, number>();

/**
 * For a page that lists the days below each other, each with the id
 * `day-2027-01-02`. It opens on the day it is given and tells the frame which
 * day has been scrolled to. Coming back to it finds the page where it was.
 */
export function DayKeeper({
  tripId,
  day: saidDay,
}: {
  tripId: string;
  day?: string;
}) {
  const day = useAskedDay(saidDay);
  /** What it opened on, and how far down it was when it was last on screen. */
  const opened = useRef<{ day?: string }>(undefined);
  const height = useRef(0);
  const address = useRef("");

  useEffect(() => {
    const { pathname, search, hash } = window.location;
    address.current = pathname + search;
    const before = opened.current
      ? opened.current.day === day && height.current
      : !hash && leftAt.get(address.current);
    opened.current = { day };
    if (typeof before === "number") {
      height.current = before;
      window.scrollTo(0, before);
      return;
    }
    // A look named after the # is found by the page itself.
    const part = !window.location.hash && day && shownPart(`day-${day}`);
    // Where the day is on screen already, the ones before it stay there too.
    if (part && !isWhole(part)) part.scrollIntoView();
    height.current = window.scrollY;
  }, [day]);

  useEffect(() => {
    let frame = 0;
    const look = () => {
      frame = 0;
      // Where the page was put says nothing new: the last day of a list can
      // lie too low to ever reach the line.
      if (window.scrollY === height.current) return;
      height.current = window.scrollY;
      leftAt.set(address.current, height.current);
      const days = daysAtLine();
      if (days.length === 0 || days.includes(keptIn(tripId).day ?? "")) return;
      keepPlace(tripId, { day: days[0] });
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(look);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [tripId]);
  return null;
}
