"use client";

import { Check, Undo2 } from "lucide-react";
import {
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useRef,
  useState,
} from "react";
import { pull, readSwipe, SWIPE_TO_TICK } from "./swipe";

/** A finger that starts this close to the screen's edge belongs to the phone's own back gesture. */
const EDGE = 24;

/**
 * A row of the packing list that can be swiped right to tick it, or to untick
 * it once it is packed. The tick itself stays where it is: a swipe only does
 * what a tap on it does, so mouse, keyboard and screen readers lose nothing.
 */
export function SwipeToPack({
  packed,
  children,
}: {
  packed: boolean;
  children: ReactNode;
}) {
  const row = useRef<HTMLLIElement>(null);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const swiping = useRef(false);
  // A swipe ends with a click on whatever was under the finger: swallow it.
  const justSwiped = useRef(false);
  const [dx, setDx] = useState(0);
  const [settling, setSettling] = useState(false);

  function down(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" || event.clientX < EDGE) return;
    // The edit sheet opens from inside the row: a drag in there is not ours.
    if ((event.target as Element).closest("dialog")) return;
    start.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
    swiping.current = false;
    setSettling(false);
  }

  function move(event: ReactPointerEvent<HTMLDivElement>) {
    const from = start.current;
    if (!from || from.id !== event.pointerId) return;
    const across = event.clientX - from.x;
    if (!swiping.current) {
      const read = readSwipe(across, event.clientY - from.y);
      if (read === "scroll") start.current = null;
      if (read !== "swipe") return;
      swiping.current = true;
      // Keeps the gesture ours if the finger leaves the row. A browser that
      // has already let go of the pointer refuses, which is fine.
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {}
    }
    setDx(pull(across));
  }

  function up(event: ReactPointerEvent<HTMLDivElement>) {
    const from = start.current;
    start.current = null;
    if (!from || !swiping.current) return;
    swiping.current = false;
    const far = pull(event.clientX - from.x) >= SWIPE_TO_TICK;
    setSettling(true);
    setDx(0);
    if (far) {
      // The tick knows how to flip at once, save, and say so if saving
      // fails: a swipe presses it instead of doing all that a second time.
      row.current
        ?.querySelector<HTMLInputElement>('input[type="checkbox"]')
        ?.click();
    }
    // Only now, so the press above is not swallowed with the stray click.
    justSwiped.current = true;
    setTimeout(() => {
      justSwiped.current = false;
    }, 350);
  }

  function cancel() {
    start.current = null;
    swiping.current = false;
    setSettling(true);
    setDx(0);
  }

  const ready = dx >= SWIPE_TO_TICK;
  const Mark = packed ? Undo2 : Check;
  return (
    <li ref={row} className="relative overflow-hidden">
      {dx > 0 && (
        <div
          aria-hidden
          className={`absolute inset-y-0 left-0 flex items-center gap-2 pl-4 text-sm font-medium transition-colors ${
            packed
              ? ready
                ? "bg-muted-foreground text-white"
                : "bg-muted text-muted-foreground"
              : ready
                ? "bg-brand text-brand-foreground"
                : "bg-brand-soft text-brand"
          }`}
          style={{ width: dx }}
        >
          <Mark className="size-5 shrink-0" strokeWidth={2.5} />
          {dx > 110 && (
            <span className="truncate">{packed ? "Not packed" : "Packed"}</span>
          )}
        </div>
      )}
      <div
        className={`flex touch-pan-y items-center ${settling ? "motion-safe:transition-transform motion-safe:duration-200" : ""}`}
        style={dx > 0 ? { transform: `translateX(${dx}px)` } : undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        onClickCapture={(event) => {
          if (!justSwiped.current) return;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        {children}
      </div>
    </li>
  );
}
