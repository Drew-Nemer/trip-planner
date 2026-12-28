"use client";

import { type PointerEvent, useRef } from "react";
import { ZONES, type Zone } from "./rack";

/** A sideways drag this long, and more sideways than up or down, is a swipe. */
const SWIPE = 28;

/**
 * Invisible bands over the figure. A tap on one opens that part of the
 * outfit; a sideways swipe on one flips to the next piece on its rack.
 * Up-and-down drags are left to the page, so the screen still scrolls.
 */
export function FigureZones({
  onTap,
  onSwipe,
}: {
  onTap: (zone: Zone) => void;
  onSwipe: (zone: Zone, step: 1 | -1) => void;
}) {
  const start = useRef<{ x: number; y: number } | null>(null);
  // A swipe that ends on the band it started on is also a click; skip that one.
  const swiped = useRef(false);

  const finish = (zone: Zone, event: PointerEvent) => {
    const from = start.current;
    start.current = null;
    if (!from) return;
    const across = event.clientX - from.x;
    const down = event.clientY - from.y;
    if (Math.abs(across) < SWIPE || Math.abs(across) < Math.abs(down) * 1.5) {
      return;
    }
    swiped.current = true;
    // Swiping left brings the next piece in from the right, like a rack.
    onSwipe(zone, across < 0 ? 1 : -1);
  };

  return (
    <div className="absolute inset-0">
      {ZONES.map((zone) => (
        <button
          key={zone.name}
          type="button"
          aria-label={`Change what is on the ${zone.name}`}
          className="absolute inset-x-0 cursor-pointer touch-pan-y rounded-xl outline-offset-[-2px] select-none"
          style={{ top: `${zone.top}%`, height: `${zone.height}%` }}
          onPointerDown={(event) => {
            swiped.current = false;
            start.current = { x: event.clientX, y: event.clientY };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerUp={(event) => finish(zone, event)}
          onPointerCancel={() => {
            start.current = null;
          }}
          onClick={() => {
            if (swiped.current) {
              swiped.current = false;
              return;
            }
            onTap(zone);
          }}
        />
      ))}
    </div>
  );
}
