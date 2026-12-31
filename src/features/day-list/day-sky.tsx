"use client";

import { Plus } from "lucide-react";
import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { useDropTarget } from "@/components/kit/motion";
import { type Now, useNow } from "@/components/use-now";
import {
  type ShownDraft,
  useShownDraft,
  useStartAdding,
} from "@/features/add-plan/adding";
import { stampOf } from "@/features/itinerary/over";
import { OpenPlan } from "@/features/plan-panel/panel-host";
import { BesideDrop, GapDrop, MovablePlan } from "@/features/shelf/drops";
import { dropId } from "@/features/shelf/ideas";
import { type Pending, usePending } from "@/features/shelf/placing";
import {
  firstLight,
  inkAt,
  inkOn,
  isDark,
  type SkyInk,
  skyAt,
  skyBetween,
} from "@/features/sky/colors";
import { Cloud, NightLand, Stars, Sun } from "@/features/sky/decor";
import type { Night } from "@/features/sky/nights";
import type { SunTimes } from "@/features/sky/sun";
import { formatDrive } from "@/features/travel/timing";
import type { Stamp } from "@/lib/clock";
import { formatTime } from "@/lib/dates";
import {
  DAY_SHEET,
  HAIRLINE,
  LIST_WIDTH,
  ROW_COLUMNS,
  SHEET_DASHED,
  SKY_SOFT,
  STANDING_ROOM,
  shortClock,
  toClock,
  WORDS_AT,
} from "./row-style";
import {
  type Bar,
  type BarRow,
  type LaidRow,
  laySky,
  type OpenRow,
  offeredAt,
  openHeight,
  type SceneRow,
  saysFree,
  sheetRows,
  withDraft,
  withNow,
  withPlaced,
} from "./scene";
import { Stands } from "./stands";

const INK = "#111114";

/** How far down the words of open sky reach, in pixels. */
const WORDS = 44;

/** Which part of a row's sky its time label is on: the top of it. */
const LABEL = 0.5;

const say = (minutes: number) => formatTime(toClock(minutes));

/**
 * One day drawn under its own sky. It takes the rows as they were worked out
 * on the server and adds the two things only this device knows: what time it
 * is, and the plan being typed.
 */
export function DaySky({
  day,
  name,
  weather,
  sun,
  rows,
  nodes,
  worn,
  first,
  firstSteps,
  above,
  deleted,
  night,
  late,
  nowOnServer,
  children,
}: {
  day: string;
  /** "Saturday, Jan 2". */
  name: string;
  weather: string | null;
  sun: SunTimes;
  rows: SceneRow[];
  /** What each plan and line shows, by its row's key. */
  nodes: Record<string, ReactNode>;
  /** The outfits worn for each plan, by its row's key. */
  worn: Record<string, string[]>;
  first: boolean;
  firstSteps: ReactNode;
  above?: ReactNode;
  /** What was deleted from the day, in the dark after its last plan. */
  deleted?: ReactNode;
  /** The place they sleep in that night. */
  night: Night;
  /** What to do when they are behind, on the line of now. */
  late?: ReactNode;
  nowOnServer: Stamp | null;
  /** What stands on the land at the end of the day. */
  children?: ReactNode;
}) {
  const now = useNow(nowOnServer);
  const startAdding = useStartAdding();
  const typing = useShownDraft();
  const pending = usePending();
  const coming = pending && landing(pending, day, rows);
  const typed = typing?.day === day ? typing : null;
  const draft = coming
    ? {
        ...DROPPED,
        ...coming,
        name: pending.title,
        picture: pending.picture,
        day,
      }
    : typed;
  const today = now?.today === day;
  // How far into the day it is: past days are over, later ones untouched.
  const past = !now
    ? Number.NEGATIVE_INFINITY
    : today
      ? now.minutes
      : now.today > day
        ? Number.POSITIVE_INFINITY
        : Number.NEGATIVE_INFINITY;
  const shown = coming ? withPlaced(rows, coming) : withDraft(rows, draft);
  const sky = laySky(withNow(shown, today ? past : null), sun);
  // Yesterday is no place to put a plan.
  const open = past !== Number.POSITIVE_INFINITY;
  const target = useDropTarget(
    open ? dropId.day(day) : NOWHERE,
    open ? undefined : [],
  );
  const opensAt = sky.rows[0]?.from ?? sky.opens;
  const lastAt = sky.rows.at(-1)?.to ?? opensAt;
  // The day's name is read on one color where the light changes too fast.
  const opens =
    inkOn(sun, sky.opens, opensAt) === "frost" ? opensAt : sky.opens;
  const wearing = lookWornBy(sky.rows, worn);
  const leaving = pending ? `plan-${pending.id}` : null;
  const sheet = sheetRows(sky.rows);
  const onSheet = (index: number) =>
    sheet !== null && index >= sheet.first && index <= sheet.last;
  const sunIn = today
    ? null
    : sunRow(
        sky.rows.filter((_, index) => !onSheet(index)),
        sun,
      );
  const [weekday, date] = name.split(", ");

  return (
    <section
      ref={target.ref}
      aria-label={name}
      // A link to this day, and the strip that names it, look for it here.
      id={`day-${day}`}
      data-day={day}
      // Its morning is under the strip then, with its name just below.
      className="relative isolate scroll-mt-[calc(var(--frame-top)-3.25rem)] overflow-x-clip [--land:#4c54a3] md:[--land:#545fa9]"
    >
      {target.over && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-1.5 top-2 bottom-2 z-4 rounded-3xl border-3 border-white/90"
        />
      )}
      {!first && (
        // Out of last night's snow and into this morning's first light.
        <div aria-hidden className="h-13" style={dawn(sun, opens)} />
      )}
      <header
        className={`pb-3 ${first ? "pt-[calc(var(--frame-top)+0.75rem)]" : "pt-1"}`}
        style={{
          background: skyBetween(sun, opens, opensAt),
          color: inkColor(inkAt(sun, opens)),
        }}
      >
        {/* On a phone the first day's name is in the strip from the start. */}
        <h2
          className={`${LIST_WIDTH} z-2 px-4 font-display text-3xl leading-9 italic ${first ? "max-md:sr-only" : ""}`}
        >
          {weekday}
          <span className="as-typed ml-2 font-sans text-sm font-bold not-italic">
            {date}
            {weather && `, ${weather}`}
          </span>
        </h2>
        {above && (
          <div
            className={`${LIST_WIDTH} z-2 px-2.5 pt-1 pb-2.5 has-[>:empty]:hidden`}
          >
            {above}
          </div>
        )}
      </header>
      {/* One column, where each row has its line. That way the sheet can lie
          behind as many of them as it needs to, and no plan is ever moved.
          It comes first, so it covers clouds and towers but no words. */}
      <ol className="grid grid-cols-1">
        {sheet && (
          <li
            aria-hidden
            className="pointer-events-none relative z-2 grid"
            style={{ gridArea: `${sheet.first + 1} / 1 / ${sheet.last + 2}` }}
          >
            <div className={ROW_COLUMNS}>
              <div className={`col-start-2 ${DAY_SHEET}`} />
            </div>
          </li>
        )}
        {sky.rows.map((row, index) => (
          <Row
            key={row.key}
            row={row}
            before={sky.rows[index - 1]}
            after={sky.rows[index + 1]}
            sun={sun}
            over={isRowOver(row, past, now)}
            order={index}
            onSheet={onSheet(index)}
            starts={index === sheet?.first}
            ends={index === sheet?.last}
            withSun={row.key === sunIn}
            leaving={row.key === leaving && !(row.type === "bar" && row.beside)}
            drop={open ? dropOn(row, day, past) : null}
          >
            {row.type === "now" ? (
              <NowLine
                row={row}
                sun={sun}
                onSheet={onSheet(index)}
                wearing={wearing}
                late={late}
              />
            ) : row.type === "open" ? (
              <Open
                row={row}
                onSheet={onSheet(index)}
                over={row.until !== null && row.until <= past}
                fromNow={sky.rows[index - 1]?.type === "now"}
                firstSteps={firstSteps}
                onAdd={() =>
                  startAdding({
                    gap: { day, at: offeredAt(row), until: row.until },
                  })
                }
              />
            ) : row.type === "draft" && draft ? (
              <DraftBar draft={draft} />
            ) : row.type === "bar" ? (
              <Bars
                row={row}
                nodes={nodes}
                sun={sun}
                now={now}
                leaving={leaving}
              />
            ) : (
              nodes[row.key]
            )}
          </Row>
        ))}
      </ol>
      <Dusk sun={sun} from={lastAt} to={sky.ends} />
      {deleted && (
        <div
          className="empty:hidden"
          style={{
            background: skyAt(sun, sky.ends),
            boxShadow: `0 1px 0 ${skyAt(sun, sky.ends)}`,
          }}
        >
          {deleted}
        </div>
      )}
      <div
        className="relative min-h-38 md:min-h-[calc(max(16.5rem,20.3vw)-4.375rem)]"
        style={{
          background: `linear-gradient(${skyAt(sun, sky.ends)} 7rem, var(--land) 7rem)`,
        }}
      >
        {/* The peaks rise behind the day's last rows. */}
        <Stars className="inset-x-0 -top-17.5 z-1 h-28 w-full" />
        <NightLand
          night={night}
          // Words and a plus stand high up on an empty day, not on towers.
          low={!sky.rows.some(({ type }) => type === "bar" || type === "draft")}
          className="inset-x-0 -top-17.5 z-1"
        />
        <div className="relative z-2 space-y-2 pt-17.5 pb-6">{children}</div>
      </div>
    </section>
  );
}

/** For a day that takes no plans, which still needs an id. */
const NOWHERE = "past";

/** What is not known yet of a plan that was just let go. */
const DROPPED = { at: null, until: null, detail: "Saving" };

/** Where on this day a plan is going that was just let go, or null. */
function landing({ spot }: Pending, day: string, rows: SceneRow[]) {
  if (spot.to === "shelf") return null;
  if (spot.to === "beside") {
    return rows.some(({ key }) => key === `plan-${spot.plan}`)
      ? { beside: spot.plan, side: spot.side }
      : null;
  }
  if (spot.day !== day) return null;
  const at =
    spot.to === "gap" ? spot.from : spot.to === "time" ? spot.at : null;
  return { at, until: null };
}

/** What letting a plan go on a row means, if it means anything. */
function dropOn(row: LaidRow, day: string, past: number): ReactNode {
  if (row.type === "open") {
    if (row.until !== null && row.until <= past) return null;
    // A day with nothing at a set time needs no time for this either.
    if (row.first && row.until === null) return null;
    return <GapDrop day={day} from={row.at} until={row.until} />;
  }
  if (row.from < past && row.type !== "now") return null;
  const [, kind, plan] = /^(plan|ready|leave)-(.+)$/.exec(row.key) ?? [];
  if (!plan || (row.type === "bar" && row.maybe)) return null;
  return (
    <BesideDrop plan={plan} only={kind === "plan" ? undefined : "before"} />
  );
}

const inkColor = (ink: SkyInk) => (ink === "white" ? "#fff" : INK);

/** The sky between two days: the land's blue, then the colors before dawn. */
function dawn(sun: SunTimes, opens: number): CSSProperties {
  const from = Math.min(opens, firstLight(sun));
  return {
    background: `linear-gradient(var(--land), ${skyAt(sun, from - 35)} 35%, ${skyAt(sun, from - 18)} 65%, ${skyAt(sun, opens)})`,
  };
}

/** The day's length in clouds: where each drifts, over and over. */
const CLOUDS = [
  "-top-5 right-5 w-26 opacity-80 md:right-[16%]",
  "top-7 -left-3.5 w-19 opacity-65 md:left-[9%]",
  "-top-4 -right-2 w-21 opacity-60 md:right-[7%]",
];

const isOver = ({ done, overAt }: Bar, now: Now | null): boolean =>
  done || (now !== null && overAt !== null && overAt <= stampOf(now));

/** Whether everything in a row is behind them. */
function isRowOver(row: LaidRow, past: number, now: Now | null): boolean {
  if (row.type !== "bar") return past === Number.POSITIVE_INFINITY;
  return isOver(row, now) && (!row.beside || isOver(row.beside, now));
}

/**
 * The plan of a row, or two of them side by side when different people have
 * something on in the same hour. Each half is over, and moves, by itself.
 */
function Bars({
  row,
  nodes,
  sun,
  now,
  leaving,
}: {
  row: LaidRow & BarRow;
  nodes: Record<string, ReactNode>;
  sun: SunTimes;
  now: Now | null;
  /** The plan that was just picked up and put somewhere else. */
  leaving: string | null;
}) {
  const draw = (bar: Bar) =>
    bar.moves && !isOver(bar, now) ? (
      <MovablePlan id={bar.key.slice("plan-".length)}>
        {nodes[bar.key]}
      </MovablePlan>
    ) : (
      nodes[bar.key]
    );
  if (!row.beside) return draw(row);
  const dark = isDark(sun, (row.from + row.to) / 2) ? "" : undefined;
  return (
    <div className="relative grid grid-cols-2 gap-1.5">
      <span
        aria-hidden
        className={`absolute inset-y-2 left-1/2 w-px ${HAIRLINE}`}
      />
      {[row, row.beside].map((bar) => (
        <div
          key={bar.key}
          id={bar.key}
          data-over={isOver(bar, now) ? "" : undefined}
          data-dark={dark}
          className={`group/row grid min-w-0 grid-cols-1 scroll-mt-[calc(var(--frame-top)+3rem)] ${bar.key === leaving ? "opacity-35" : ""}`}
        >
          {draw(bar)}
        </div>
      ))}
    </div>
  );
}

/** What she wears by now: for the last plan with a look, up to the line. */
function lookWornBy(rows: LaidRow[], worn: Record<string, string[]>): string[] {
  const now = rows.findIndex((row) => row.type === "now");
  const last = rows
    .slice(0, Math.max(now, 0))
    .findLast((row) => worn[row.key]?.length);
  return last ? worn[last.key] : [];
}

/** Where in its row the sun stands: this far down. */
const SUN_AT = 0.6;

/**
 * On a day that is not today the sun stands in its first open stretch that is
 * still light where it hangs, above the colors of the evening. With none,
 * there is no sun.
 */
function sunRow(rows: LaidRow[], sun: SunTimes): string | null {
  return (
    rows.find(
      (row) =>
        row.type === "open" &&
        openHeight(row) >= 90 &&
        row.from >= sun.rise &&
        row.from + (row.to - row.from) * SUN_AT < sun.set - 75,
    )?.key ?? null
  );
}

/** A maybe and a plan being typed have a dashed line around them already. */
const isDashed = (row: LaidRow) =>
  row.type === "draft" || (row.type === "bar" && row.maybe);

/** Whether a hairline parts a plan from what comes after it on the sheet. */
const hasHairline = (row: LaidRow | undefined, after: LaidRow | undefined) =>
  row !== undefined &&
  (row.type === "bar" || (row.type === "line" && row.isPlan)) &&
  after !== undefined &&
  after.type !== "now" &&
  !isDashed(row) &&
  !isDashed(after);

/**
 * One row and the stretch of sky behind it. On the day's sheet it is always
 * written in ink. What is written straight on the sky takes ink or white,
 * whichever can be read on that stretch, and stands on something frosted in
 * the short while after sunset when neither can.
 */
function Row({
  row,
  before,
  after,
  sun,
  over,
  order,
  onSheet,
  starts,
  ends,
  withSun,
  leaving,
  drop,
  children,
}: {
  row: LaidRow;
  before: LaidRow | undefined;
  after: LaidRow | undefined;
  sun: SunTimes;
  over: boolean;
  order: number;
  /** The day's sheet is behind it. */
  onSheet: boolean;
  /** The sheet begins with it. */
  starts: boolean;
  /** The sheet ends with it. */
  ends: boolean;
  withSun: boolean;
  /** It was just picked up and put somewhere else. */
  leaving: boolean;
  /** Where in the row something can be let go. */
  drop: ReactNode;
  children: ReactNode;
}) {
  const { from, to } = row;
  const span = to - from;
  // The words of open sky are at the top of it; a line's fill the row.
  const reach = row.type === "open" ? Math.min(1, WORDS / openHeight(row)) : 1;
  const readable = inkOn(sun, from, from + span * reach);
  // Free time that starts just before sunset keeps the last light behind its
  // words, and the sun goes down below them.
  const held =
    !onSheet &&
    row.type === "open" &&
    readable === "frost" &&
    openHeight(row) > 2 * WORDS;
  const ink = onSheet ? "ink" : held ? inkOn(sun, from, from) : readable;
  const labelInk = inkOn(sun, from, from + span * LABEL);
  const middle = from + span / 2;
  const light = from >= sun.rise - 20 && to <= sun.set - 30;
  // A figure stands taller than her bar, so the bar above needs the room.
  const crowded =
    row.type === "bar" &&
    row.standing > 0 &&
    (before?.type === "bar" || before?.type === "draft");
  // With two side by side one of them stands in the middle, under any words.
  const beside = row.type === "bar" ? row.beside : undefined;
  const headroom =
    beside && row.type === "bar" && row.standing + beside.standing > 0
      ? "pt-5 md:pt-8"
      : crowded
        ? "pt-8"
        : "";

  // The words of a line stop short of whoever stands on the bar under it.
  const under =
    row.type === "line" &&
    after?.type === "bar" &&
    !after.beside &&
    after.standing;
  // A line of words needs some air at the edges and under a hairline.
  const isLine = row.type === "line";
  const isParted = !ends && hasHairline(row, after);
  const air = `${isLine && (starts || hasHairline(before, row)) ? "pt-1.5" : ""} ${isLine && ends ? "pb-1.5" : isParted ? "pb-1.25" : ""}`;

  return (
    <li
      // Two side by side are each looked for on their own.
      id={row.key.startsWith("plan-") && !beside ? row.key : undefined}
      data-row={row.type}
      data-over={over ? "" : undefined}
      data-dark={isDark(sun, middle) ? "" : undefined}
      data-frost={ink === "frost" ? "" : undefined}
      className={`group/row relative scroll-mt-[calc(var(--frame-top)+3rem)] ${
        row.type === "bar" || row.type === "draft" ? `py-1.25 ${headroom}` : air
      }`}
      style={{
        gridArea: `${order + 1} / 1`,
        background: held
          ? `${skyBetween(sun, from, to)} 0 ${WORDS}px / 100% calc(100% - ${WORDS}px) no-repeat ${skyAt(sun, from)}`
          : skyBetween(sun, from, to),
        // Closes the hairline a fraction of a pixel can leave between rows.
        boxShadow: `0 1px 0 ${skyAt(sun, to)}`,
        color: inkColor(ink),
      }}
    >
      {light && order % 2 === 1 && (
        <Cloud className={`z-1 ${CLOUDS[((order - 1) / 2) % CLOUDS.length]}`} />
      )}
      {isDark(sun, from) && order % 2 === 0 && (
        <Stars className="inset-0 z-1 size-full" few={order} />
      )}
      {withSun && <Sun className="top-3/5 left-3/5 z-1" />}
      <div className={`${ROW_COLUMNS} ${leaving ? "opacity-35" : ""}`}>
        {drop}
        {row.type !== "now" && row.type !== "open" && (
          <TimeLabel row={row} ink={labelInk} />
        )}
        <div
          className={`col-start-2 min-w-0 ${isLine ? STANDING_ROOM[under || 0] : ""}`}
        >
          {children}
        </div>
        {isParted && (
          <span
            aria-hidden
            className={`absolute right-6 -bottom-1.25 left-[7.8125rem] h-px ${HAIRLINE}`}
          />
        )}
      </div>
    </li>
  );
}

/** The column is narrow, so the long one may break. */
const PARTS: Record<string, string> = {
  Morning: "Morning",
  Lunch: "Lunch",
  Afternoon: "After\u00adnoon",
  Dinner: "Dinner",
  Evening: "Evening",
};

/** An hour in the narrow column: the half of the day stands under it. */
function Clock({ at }: { at: number }) {
  return (
    <>
      <span aria-hidden className="block leading-4">
        {shortClock(toClock(at))}
        <span className="block text-[0.7rem] leading-3 font-bold">
          {at % 1440 < 720 ? "AM" : "PM"}
        </span>
      </span>
      <span className="sr-only">{say(at)}</span>
    </>
  );
}

/** When a row is, in the ink that reads on the sky beside it. */
function TimeLabel({ row, ink }: { row: LaidRow; ink: SkyInk }) {
  const tall = row.type !== "line";
  const maybe = row.type === "bar" && row.maybe;
  if (row.at === null && row.type === "line") {
    return row.addsTimeTo ? <AddTime to={row.addsTimeTo} /> : <span />;
  }
  return (
    <span
      className={`justify-self-end text-right leading-5 font-extrabold tabular-nums ${
        row.at === null ? "text-xs" : "text-[0.905rem]"
      } ${tall ? "mt-2.5" : "self-center"} ${
        ink === "frost" ? "h-fit rounded-lg bg-white/80 px-1 py-0.5" : ""
      }`}
      style={{ color: inkColor(ink) }}
    >
      {row.at === null ? (
        maybe ? (
          "Maybe"
        ) : (
          (row.type === "bar" && row.part && PARTS[row.part]) || "Any time"
        )
      ) : (
        <Clock at={row.at} />
      )}
    </span>
  );
}

/** Where the hour of a check-out will stand, once someone knows it. */
function AddTime({ to }: { to: string }) {
  return (
    <OpenPlan
      id={to}
      view="when"
      label="Add the time to check out"
      className="press relative h-6 cursor-pointer self-center justify-self-end rounded-lg border-[1.5px] border-dashed border-[#302c7c] bg-white/86 px-1 text-xs font-extrabold whitespace-nowrap text-[#111114] after:absolute after:-inset-y-2.5 after:inset-x-0"
    >
      + Time
    </OpenPlan>
  );
}

/** Time to spare, which is only more room, with a way to put a plan in it. */
function Open({
  row,
  onSheet,
  over,
  fromNow,
  firstSteps,
  onAdd,
}: {
  row: LaidRow & OpenRow;
  onSheet: boolean;
  /** It has gone by, so there is nothing left to say about it. */
  over: boolean;
  /** It starts at the line that marks now. */
  fromNow: boolean;
  firstSteps: ReactNode;
  onAdd: () => void;
}) {
  const height = openHeight(row);
  if (over || !saysFree(row)) {
    return (
      <div
        aria-hidden
        style={{ height: over ? Math.min(height, 44) : height }}
      />
    );
  }
  if (firstSteps) {
    return (
      <div className="pt-2.5" style={{ minHeight: height }}>
        <h3 className="pb-2 pl-0.5 text-base leading-6 font-extrabold">
          Pick one to start
        </h3>
        {firstSteps}
      </div>
    );
  }
  // The day has no hour it begins at, so a first stretch has no length.
  const minutes = row.until === null || row.first ? null : row.until - row.at;
  const length =
    minutes !== null && `${row.known ? "" : "about "}${formatDrive(minutes)}`;
  const words =
    row.until !== null
      ? `${row.waiting ? "Wait" : "Free"} until ${say(row.until)}`
      : row.first
        ? "Free all day"
        : fromNow
          ? "Nothing else planned"
          : `${row.known ? "Free after" : "Free from about"} ${say(row.at)}`;
  return (
    <div
      className={`flex items-start justify-between gap-3 pt-1.5 ${onSheet ? "pr-2" : ""}`}
      style={{ minHeight: height }}
    >
      {onSheet ? (
        // Like a line: what it is, and under it how long.
        <p
          className={`as-typed flex min-h-11 min-w-0 flex-col justify-center text-sm leading-[1.125rem] font-bold ${WORDS_AT} ${SKY_SOFT}`}
        >
          {words}
          {length && (
            <span className="text-[0.8125rem] leading-4 font-medium">
              <span className="sr-only">, </span>
              {length}
            </span>
          )}
        </p>
      ) : (
        <div className="as-typed min-w-0 pt-2.5 pl-2.5 group-data-frost/row:mt-1.5 group-data-frost/row:rounded-2xl group-data-frost/row:bg-white/80 group-data-frost/row:px-3 group-data-frost/row:py-1 group-data-frost/row:text-[#111114]">
          <p className="text-base leading-6 font-extrabold">
            {words}
            {length && (
              <span className="text-sm font-bold">
                , <span className="whitespace-nowrap">{length}</span>
              </span>
            )}
          </p>
        </div>
      )}
      <button
        type="button"
        data-tour="plan-add"
        aria-label={`Add a plan ${row.until === null && row.first ? "on this day" : `at ${say(offeredAt(row))}`}`}
        onClick={onAdd}
        className={`press grid h-11 w-12 shrink-0 cursor-pointer place-items-center rounded-[0.9375rem] ${onSheet ? "bg-[#302c7c]/9 text-[#302c7c]" : "border border-white/90 bg-white/80 text-[#111114]"}`}
      >
        <Plus className="size-4.5" strokeWidth={2.6} aria-hidden />
      </button>
    </div>
  );
}

/** The present: her, in what she has on, standing on the line of now. */
function NowLine({
  row,
  sun,
  onSheet,
  wearing,
  late,
}: {
  row: LaidRow & Extract<SceneRow, { type: "now" }>;
  sun: SunTimes;
  onSheet: boolean;
  wearing: string[];
  late: ReactNode;
}) {
  const bright = row.at >= sun.rise && row.at < sun.set - 30;
  const withSun = bright && !onSheet;
  const teal = bright || onSheet ? "#0f766e" : "#5eead4";
  const stands = !row.close && wearing.length > 0;
  return (
    <div
      id="now"
      className={`relative ${stands ? "h-29" : withSun ? "h-16 has-[button]:h-18" : "h-9 has-[button]:h-18"} group/now mb-3 scroll-mt-(--frame-top)`}
    >
      {withSun && (
        <Sun className={`left-[27%] ${stands ? "top-14" : "top-7"}`} />
      )}
      {stands && (
        <span className="absolute bottom-0 left-[45%] group-has-[button]/now:left-[52%]">
          <Stands outfits={wearing} className="h-22" />
        </span>
      )}
      <span
        className={`absolute bottom-7 z-1 ${onSheet ? "left-2.5" : "left-0"}`}
      >
        {late}
      </span>
      <span
        className={`absolute bottom-1.5 text-sm leading-5 font-extrabold ${onSheet ? "right-3.5" : "right-0"} ${bright || onSheet ? "group-data-frost/row:rounded-lg group-data-frost/row:bg-white/80 group-data-frost/row:px-1.5 group-data-frost/row:text-[#111114]" : "rounded-lg bg-white/86 px-1.5 text-[#111114]"}`}
      >
        Now{row.left !== null && `, ${formatDrive(row.left)} left here`}
      </span>
      <span
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-0.75 rounded-full"
        style={{ background: teal }}
      />
      <span
        className={`absolute right-full -bottom-3.5 mr-2 text-right text-[0.905rem] leading-5 font-extrabold tabular-nums ${bright ? "" : "rounded-lg bg-white/86 px-1 py-0.5"} text-[#0b5c56]`}
      >
        <Clock at={row.at} />
      </span>
    </div>
  );
}

/** The plan being typed, where it would go. Solid once it is added. */
function DraftBar({ draft }: { draft: ShownDraft }) {
  return (
    <div
      id="draft"
      className={`relative flex min-h-14 scroll-mt-[calc(var(--frame-top)+5rem)] items-center gap-2.5 py-1.5 pr-3 ${SHEET_DASHED} border-[#302c7c]`}
    >
      <Image
        src={draft.picture}
        alt=""
        unoptimized
        className="size-10.5 shrink-0 object-contain"
      />
      <span className="as-typed min-w-0">
        <span className="block text-[1.03rem] leading-[1.3125rem] font-extrabold break-words">
          {draft.name}
        </span>
        <span
          className={`block text-[0.845rem] leading-[1.125rem] font-semibold ${SKY_SOFT}`}
        >
          {draft.detail}
        </span>
      </span>
    </div>
  );
}

/** From the day's last row into the dark. */
function Dusk({ sun, from, to }: { sun: SunTimes; from: number; to: number }) {
  const height = Math.round(Math.min(84, 20 + (to - from) * 0.25));
  return (
    <div
      aria-hidden
      style={{
        background: skyBetween(sun, from, to),
        boxShadow: `0 1px 0 ${skyAt(sun, to)}`,
        height,
      }}
    />
  );
}
