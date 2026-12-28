"use client";

import { useEffect } from "react";
import { keepPlace } from "./trip-place";

/** Where a day counts as the one being read: just under the title strip. */
const LINE_PX = 160;

/**
 * For a page that lists the days below each other, each with the id
 * `day-2027-01-02`. It opens on the day in the address, and tells the frame
 * which day has been scrolled to.
 */
export function DayKeeper({ tripId, day }: { tripId: string; day?: string }) {
  useEffect(() => {
    if (day) document.getElementById(`day-${day}`)?.scrollIntoView();
  }, [day]);

  useEffect(() => {
    let frame = 0;
    const look = () => {
      frame = 0;
      const passed = [
        ...document.querySelectorAll<HTMLElement>('[id^="day-"]'),
      ].filter((section) => {
        const { top, height } = section.getBoundingClientRect();
        return height > 0 && top <= LINE_PX;
      });
      const id = passed.at(-1)?.id;
      if (id) keepPlace(tripId, { day: id.slice("day-".length) });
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
