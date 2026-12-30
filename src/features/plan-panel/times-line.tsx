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
      {stops.length === 2 ? (
        <TwoTimes from={stops[0]} to={stops[1]} />
      ) : (
        stops.map((stop, index) => {
          const last = index === stops.length - 1;
          return (
            <span
              key={`${stop.label}${stop.at}`}
              className={`flex min-w-min items-start ${last ? "" : "flex-1"}`}
            >
              <span
                className={`flex min-w-min shrink flex-col ${WORDS} ${
                  index === 0
                    ? "items-start text-left"
                    : last
                      ? "items-end text-right"
                      : "items-center text-center"
                }`}
              >
                <Clock stop={stop} />
                <span className={LABEL}>{stop.label}</span>
              </span>
              {!last && <Between gap={stop.gap} />}
            </span>
          );
        })
      )}
    </span>
  );
}

const WORDS =
  "text-[13.5px] leading-[18px] font-semibold text-muted-foreground";
const LABEL = "as-typed line-clamp-2 break-words";

/**
 * From one time to the other, with the line all the way between them. Their
 * words share a line of their own, so a long airport takes nothing from it.
 */
function TwoTimes({ from, to }: { from: TrackStop; to: TrackStop }) {
  return (
    <span className={`min-w-0 flex-1 ${WORDS}`}>
      <span className="flex items-start">
        <Clock stop={from} />
        <Between gap={from.gap} />
        <Clock stop={to} />
      </span>
      <span className="flex justify-between gap-4">
        <span className={LABEL}>{from.label}</span>
        <span className={`text-right ${LABEL}`}>{to.label}</span>
      </span>
    </span>
  );
}

function Clock({ stop: { at, day } }: { stop: TrackStop }) {
  const [clock, half] = formatTime(at).split(" ");
  return (
    <b className="block text-[22px] leading-[27px] font-extrabold whitespace-nowrap text-foreground tabular-nums">
      {day && `${day} `}
      {clock}
      <span className="ml-0.75 text-[13.5px]">{half}</span>
    </b>
  );
}

/** The thin line, with how long it is from one to the next where that helps. */
function Between({ gap }: { gap: TrackStop["gap"] }) {
  return (
    <span
      className={`relative mx-[9px] mt-3 flex flex-1 items-center border-t-[3px] border-[#d9cdb4] ${gap ? "min-w-23" : "min-w-3.5"}`}
    >
      {gap && (
        <span className="absolute left-1/2 -top-[12px] -translate-x-1/2 bg-(--under-times,#fbfcfd) px-2 text-[13.5px] leading-5 font-bold whitespace-nowrap text-muted-foreground">
          {gap}
        </span>
      )}
    </span>
  );
}
