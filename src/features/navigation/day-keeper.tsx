"use client";

import { useEffect, useRef } from "react";
import { isShown, shownPart } from "./shown-part";
import { keepPlace, keptIn } from "./trip-place";

/** Where a day counts as the one being read: just under the title strip. */
const LINE_PX = 160;

/** The days now at the reading line: several where they stand side by side. */
function daysAtLine(): string[] {
  const passed = [...document.querySelectorAll('[id^="day-"]')]
    .filter(isShown)
    .map((part) => ({
      day: part.id.slice("day-".length),
      top: Math.round(part.getBoundingClientRect().top),
    }))
    .filter(({ top }) => top <= LINE_PX);
  const nearest = Math.max(...passed.map(({ top }) => top));
  return passed.filter(({ top }) => top === nearest).map(({ day }) => day);
}

/**
 * For a page that lists the days below each other, each with the id
 * `day-2027-01-02`. It opens on the day it is given, or on the part named
 * after the `#` in the address, and tells the frame which day has been
 * scrolled to. Coming back to it finds the page where it was.
 */
export function DayKeeper({ tripId, day }: { tripId: string; day?: string }) {
  /** What it opened on, and how far down it was when it was last on screen. */
  const opened = useRef<string>(undefined);
  const height = useRef(0);

  useEffect(() => {
    const id = day ? `day-${day}` : window.location.hash.slice(1);
    if (id === opened.current) {
      window.scrollTo(0, height.current);
      return;
    }
    opened.current = id;
    if (!id) return;
    shownPart(id)?.scrollIntoView();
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
