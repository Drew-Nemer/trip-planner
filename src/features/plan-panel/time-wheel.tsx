"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { toClock, toMinutes } from "@/features/day-list/row-style";
import { formatTime } from "@/lib/dates";
import { useEdits } from "./use-plan-edits";

const ROW = 40;
const HEIGHT = 200;
/** A wheel that has stood still this long has been let go of. */
const STILL_MS = 140;

/**
 * A time, turned to like on a phone. Going past 11 in the morning is noon by
 * itself, so morning and afternoon rarely need a hand. Works with a finger, a
 * mouse wheel, a click on a number, and the arrow keys.
 */
export function TimeWheel({
  label,
  value,
  step = 5,
  onChange,
}: {
  /** What the time is: "Starts". */
  label: string;
  /** "HH:MM". */
  value: string;
  /** Minutes between two rows. A train leaves at 10:07. */
  step?: 1 | 5;
  /** Once a column has come to rest. False puts it back where it was. */
  onChange: (value: string) => Promise<boolean>;
}) {
  const at = toMinutes(value);
  const hour = Math.floor(at / 60);
  const minute = at % 60;
  const minutes = Array.from({ length: 60 }, (_, one) => one).filter(
    // A time that was typed or read somewhere keeps its odd minute.
    (one) => one % step === 0 || one === minute,
  );
  const two = (number: number) => String(number).padStart(2, "0");
  // The columns can come to rest one after the other, before the first is
  // drawn, so each starts from the latest.
  const latest = useRef(at);
  useEffect(() => {
    latest.current = at;
  }, [at]);
  const turn = (next: (now: number) => number) => {
    latest.current = next(latest.current);
    return onChange(toClock(latest.current));
  };
  return (
    <fieldset
      className="relative mt-2 overflow-hidden"
      style={{ height: HEIGHT }}
    >
      <legend className="sr-only">
        {label}, {formatTime(value)}
      </legend>
      <span
        aria-hidden
        className="absolute inset-x-0 top-[78px] h-11 rounded-[14px] bg-[#302c7c]/8"
      />
      <div className="relative flex px-9">
        <Column
          label={`${label}, hour`}
          rows={Array.from({ length: 24 }, (_, one) => String(one % 12 || 12))}
          said={(index) => formatTime(`${two(index)}:00`)}
          at={hour}
          onRest={(index) => turn((now) => index * 60 + (now % 60))}
        />
        <Column
          label={`${label}, minutes`}
          rows={minutes.map(two)}
          at={minutes.indexOf(minute)}
          onRest={(index) =>
            turn((now) => Math.floor(now / 60) * 60 + minutes[index])
          }
        />
        <Column
          label={`${label}, morning or afternoon`}
          rows={["am", "pm"]}
          at={hour < 12 ? 0 : 1}
          onRest={(index) => turn((now) => (now % 720) + index * 720)}
        />
      </div>
    </fieldset>
  );
}

function Column({
  label,
  rows,
  said = (index) => rows[index],
  at,
  onRest,
}: {
  label: string;
  rows: string[];
  /** A row in words, where what it shows is not enough. */
  said?: (index: number) => string;
  /** Which row is in the middle. */
  at: number;
  onRest: (index: number) => Promise<boolean>;
}) {
  const { addDraft } = useEdits();
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [middle, setMiddle] = useState(at);
  const rested = useRef(at);
  /** Turned since it last came to rest. */
  const turned = useRef(false);
  const rest = useRef(onRest);
  useEffect(() => {
    rest.current = onRest;
  });

  const put = useCallback((index: number, smoothly = false) => {
    box.current?.scrollTo({
      top: index * ROW,
      behavior: smoothly ? "smooth" : "auto",
    });
  }, []);
  // Follows a change made elsewhere, such as the other end moving along.
  useLayoutEffect(() => {
    rested.current = at;
    setMiddle(at);
    put(at);
  }, [at, put]);
  // A panel that opens right on the wheel is shown a moment after the wheel is
  // made, and what isn't shown yet can't be put in place.
  useEffect(() => {
    if (!box.current) return;
    const shown = new ResizeObserver(() => put(rested.current));
    shown.observe(box.current);
    return () => shown.disconnect();
  }, [put]);

  const settle = useCallback(async () => {
    clearTimeout(timer.current);
    // Nobody turned it, so where it stands says nothing about the time.
    if (!box.current || !turned.current) return true;
    turned.current = false;
    const index = Math.round(box.current.scrollTop / ROW);
    const was = rested.current;
    if (index === was) return true;
    rested.current = index;
    const kept = await rest.current(index);
    if (!kept) {
      rested.current = was;
      put(was, true);
    }
    // A time that can't be is said and turned back, so there is nothing left
    // to keep the card open for.
    return true;
  }, [put]);
  useEffect(() => addDraft(settle), [addDraft, settle]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const calm = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const go = (index: number) =>
    put(Math.max(0, Math.min(rows.length - 1, index)), !calm());

  return (
    <div
      ref={box}
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={rows.length - 1}
      aria-valuenow={middle}
      aria-valuetext={said(middle)}
      className="flex-1 snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-[14px] outline-offset-[-3px] [scrollbar-width:none]"
      style={{ height: HEIGHT }}
      onScroll={(event) => {
        const index = Math.round(event.currentTarget.scrollTop / ROW);
        if (rows[index] !== undefined) setMiddle(index);
        turned.current = true;
        clearTimeout(timer.current);
        timer.current = setTimeout(settle, STILL_MS);
      }}
      onKeyDown={(event) => {
        const to = {
          ArrowUp: middle - 1,
          ArrowDown: middle + 1,
          PageUp: middle - 3,
          PageDown: middle + 3,
          Home: 0,
          End: rows.length - 1,
        }[event.key];
        if (to === undefined) return;
        event.preventDefault();
        put(Math.max(0, Math.min(rows.length - 1, to)));
      }}
    >
      <div style={{ height: (HEIGHT - ROW) / 2 }} />
      {rows.map((row, index) => {
        const off = Math.abs(index - middle);
        return (
          <div
            // The rows never change places.
            // biome-ignore lint/suspicious/noArrayIndexKey: an hour is there twice
            key={index}
            aria-hidden
            className={`cursor-pointer snap-center text-center leading-10 tabular-nums select-none ${
              off === 0
                ? "text-[25px] font-extrabold text-foreground"
                : off === 1
                  ? "text-xl font-semibold text-[#6a6a76]"
                  : "text-[17px] font-semibold text-[#8a8a96]"
            }`}
            style={{ height: ROW }}
            onClick={() => go(index)}
          >
            {row}
          </div>
        );
      })}
      <div style={{ height: (HEIGHT - ROW) / 2 }} />
    </div>
  );
}
