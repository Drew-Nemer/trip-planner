import type { ReactNode } from "react";
import { formatTime } from "@/lib/dates";
import type { TrackStop } from "./track";

/** The times as one sentence, for a screen reader. */
export const saidTimes = (stops: TrackStop[]) =>
  stops
    .map(({ at, day, label }) =>
      [label, day, formatTime(at)].filter(Boolean).join(" "),
    )
    .join(", ");

/**
 * A plan's times, joined by a thin line, with the word for each underneath.
 * While it is under way she stands on the line, as far along as the day is.
 */
export function TimesLine({
  stops,
  along,
  walker,
}: {
  stops: TrackStop[];
  /** From 0 to 1 while it is under way, or null. */
  along: number | null;
  /** Who stands on the line. */
  walker?: ReactNode;
}) {
  return (
    <span
      className={`relative flex items-start ${along === null ? "" : "pt-9"}`}
      aria-hidden
    >
      {along !== null && (
        <span
          className="absolute top-0 h-[46px] -translate-x-1/2"
          // Never past the edge of the card.
          style={{ left: `clamp(10px, ${along * 100}%, calc(100% - 10px))` }}
        >
          {walker}
        </span>
      )}
      {stops.map(({ at, day, label, gap }, index) => {
        const last = index === stops.length - 1;
        const [clock, half] = formatTime(at).split(" ");
        return (
          <span
            key={`${label}${at}`}
            className={`flex min-w-min items-start ${last ? "" : "flex-1"}`}
          >
            <span
              className={`flex min-w-min shrink flex-col text-[13.5px] leading-[18px] font-semibold text-muted-foreground ${
                index === 0
                  ? "items-start text-left"
                  : last
                    ? "items-end text-right"
                    : "items-center text-center"
              }`}
            >
              <b className="block text-[22px] leading-[27px] font-extrabold whitespace-nowrap text-foreground tabular-nums">
                {day && `${day} `}
                {clock}
                <span className="ml-0.75 text-[13.5px]">{half}</span>
              </b>
              <span className="as-typed line-clamp-2 break-words">{label}</span>
            </span>
            {!last && (
              <span
                className={`relative mx-[9px] mt-3 flex flex-1 items-center border-t-[3px] border-[#d9cdb4] ${gap ? "min-w-23" : "min-w-3.5"}`}
              >
                {gap && (
                  <span className="absolute left-1/2 -top-[12px] -translate-x-1/2 bg-[#fbfcfd] px-2 text-[13.5px] leading-5 font-bold whitespace-nowrap text-muted-foreground">
                    {gap}
                  </span>
                )}
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}
