"use client";

import { unstable_rethrow, useRouter } from "next/navigation";
import {
  type ReactNode,
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
} from "react";
import { checkConnection } from "@/components/connection";
import { dismissToast, toast } from "@/components/kit/toast-store";
import {
  announceSaved,
  saved,
  whyNotSaved,
  withSignal,
} from "@/components/save-failed";
import { type Now, useNow } from "@/components/use-now";
import { useStartAdding } from "@/features/add-plan/adding";
import { setPlanTimes } from "@/features/itinerary/check-actions";
import { toMinutes } from "@/features/itinerary/slots";
import { Countdown } from "@/features/navigation/countdown";
import { TitleStrip } from "@/features/navigation/title-strip";
import type { MenuProps } from "@/features/navigation/trip-menus";
import { keepPlace } from "@/features/navigation/trip-place";
import {
  type Days,
  nearestLevel,
  phoneLevels,
  tripHref,
} from "@/features/navigation/trip-views";
import { useAskedDay } from "@/features/offline/asked-day";
import { noteInAddress } from "@/lib/address";
import type { Stamp } from "@/lib/clock";
import type { TravelMode } from "@/lib/database.types";
import {
  daysBetween,
  formatDays,
  formatMonthDay,
  formatWeekday,
} from "@/lib/dates";
import styles from "./calendar.module.css";
import type { CalendarDay, CalendarPlace, CalendarPlan } from "./calendar-plan";
import { Columns, type ColumnsHandle, mostAcross } from "./columns";
import { clockWithHalf } from "./hours";
import { isUrgentOn, OpenThings } from "./missing";
import {
  isSameSlot,
  type Landing,
  type Move,
  slotAt,
  withMoves,
} from "./moving";
import { findOpen } from "./open-words";
import { Rows } from "./rows-view";
import { ShowAdded } from "./show-added";
import { useIsPhone, useWindowSize } from "./use-screen";

/** More days than this side by side are too narrow to read: they lie down. */
const MOST_ACROSS = { phone: 5, wide: 8 };
/** On a tablet eight columns would be too narrow to read a name in. */
const LEAST_COLUMN = 110;

export type CalendarTrip = {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  travel_mode: TravelMode;
};

/** What every part of the calendar needs to know. */
export type CalendarFacts = {
  spaceKey: string;
  trip: CalendarTrip;
  days: CalendarDay[];
  places: CalendarPlace[];
  now: Now | null;
  isPhone: boolean;
  /** Missing looks turn red in the last week before they are worn. */
  isUrgent: (day: string) => boolean;
  dayHref: (day: string) => string;
  /** Opens the add panel on a stretch of free time. */
  addAt: (day: string, at: number) => void;
  credits: ReactNode;
};

const NO_MOVES: Move[] = [];

/**
 * The trip as one calendar that comes closer by or goes further away: a few
 * days side by side, or the whole trip with a row for each day.
 */
export function Calendar({
  spaceKey,
  trip,
  menu,
  span,
  openOn: saidOn,
  days: savedDays,
  places,
  weatherFor,
  noTown,
  nowOnServer,
  isPhoneOnServer,
  withLooks,
  tools,
  add,
}: {
  spaceKey: string;
  trip: CalendarTrip;
  menu: MenuProps;
  /** How many days the address asks for. */
  span: Days;
  /** The day in the address, if any. */
  openOn: string | undefined;
  days: CalendarDay[];
  places: CalendarPlace[];
  /** The place the forecast is for. */
  weatherFor: string | null;
  /** A state named as the place, with no town known in it. */
  noTown: string | null;
  nowOnServer: Stamp | null;
  isPhoneOnServer: boolean;
  withLooks: boolean;
  tools: ReactNode;
  add: ReactNode;
}) {
  const router = useRouter();
  const openOn = useAskedDay(saidOn);
  const now = useNow(nowOnServer);
  const isPhone = useIsPhone(isPhoneOnServer);
  const { width } = useWindowSize(isPhone);
  const start = useStartAdding();
  const [moves, addMove] = useOptimistic(
    NO_MOVES,
    (before: Move[], move: Move) => [...before, move],
  );
  const days = useMemo(() => withMoves(savedDays, moves), [savedDays, moves]);
  const { today } = now ?? {};

  // It opens on the day in the address, or on today while the trip is on.
  const opening =
    days.find(({ day }) => day === openOn)?.day ??
    days.find(({ day }) => day === today)?.day ??
    trip.start_date;
  const asked = `${span} ${openOn}`;
  const [view, setView] = useState({ asked, span, day: opening });
  // Where the days have slid to since, for the title.
  const [left, setLeft] = useState(opening);
  if (view.asked !== asked) {
    setView({ asked, span, day: opening });
    setLeft(opening);
  }
  const levels = isPhone ? phoneLevels(days.length) : undefined;
  const level = nearestLevel("calendar", view.span, levels);
  const across = level === "all" ? days.length : Math.min(level, days.length);
  const isRows = isPhone
    ? across > MOST_ACROSS.phone
    : across > MOST_ACROSS.wide || width < across * LEAST_COLUMN;

  // The same for what runs between two drawings. A saved copy is drawn for no
  // day and told the right one only then, so it has to follow every change.
  const inView = useRef(left);
  useLayoutEffect(() => {
    inView.current = left;
  }, [left]);
  const onDay = useCallback(
    (day: string) => {
      if (inView.current === day) return;
      setLeft(day);
      noteInAddress({ day });
      keepPlace(trip.id, { day });
    },
    [trip.id],
  );
  const goTo = (to: Days) => {
    const day = left;
    if (to === 1) {
      router.push(
        tripHref(spaceKey, trip.id, {
          look: "calendar",
          days: 1,
          day,
          outfits: withLooks ? undefined : "off",
        }),
      );
      return;
    }
    setView({ asked, span: to, day });
    noteInAddress({ days: String(to), day });
    keepPlace(trip.id, { look: "calendar", days: to, day });
  };
  // Reading the page anew puts back the address the router knows.
  // biome-ignore lint/correctness/useExhaustiveDependencies: new days are what says that the page was read again
  useEffect(() => {
    if (view.span !== span) {
      noteInAddress({ days: String(view.span), day: inView.current });
      keepPlace(trip.id, { days: view.span, day: inView.current });
    }
  }, [savedDays, view.span, span, trip.id]);

  const notice = useRef<number>(undefined);
  const move = (plan: CalendarPlan, { day, start }: Landing) => {
    const from = plan.slot;
    const to = slotAt(plan, day, start);
    if (isSameSlot(from, to)) return;
    // The Undo of the move before this one would come too late now.
    dismissToast(notice.current ?? 0);
    const undo = () =>
      startTransition(async () => {
        addMove({ id: plan.key, to: from, was: plan });
        try {
          const isBack = await withSignal(() =>
            setPlanTimes(spaceKey, plan.id, to, from),
          );
          announceSaved();
          if (!isBack) {
            toast(`${plan.short} has changed since. Here is how it is now.`);
          }
        } catch (error) {
          unstable_rethrow(error);
          console.error(error);
          void checkConnection();
          // It can still be taken back, once there is signal again.
          notice.current = toast(whyNotSaved(error), {
            tone: "problem",
            action: { label: "Undo", onClick: undo },
          });
        }
      });
    startTransition(async () => {
      addMove({ id: plan.key, to });
      let isMoved = false;
      const isSaved = await saved(async () => {
        isMoved = await setPlanTimes(spaceKey, plan.id, from, to);
      });
      if (!isSaved) return;
      if (!isMoved) {
        toast(`${plan.short} was moved by someone else in the meantime`);
        return;
      }
      const where = [
        day !== from.day && formatWeekday(day),
        to.start_time && clockWithHalf(toMinutes(to.start_time)),
      ];
      const words = where.filter(Boolean).join(", ");
      notice.current = toast(`${plan.short} moved to ${words}`, {
        action: { label: "Undo", onClick: undo },
      });
    });
  };

  const facts: CalendarFacts = {
    spaceKey,
    trip,
    days,
    places,
    now,
    isPhone,
    isUrgent: (day) => isUrgentOn(day, today),
    dayHref: (day) =>
      tripHref(spaceKey, trip.id, {
        look: "calendar",
        days: 1,
        day,
        outfits: withLooks ? undefined : "off",
      }),
    addAt: (day, at) => {
      const next = days
        .find((one) => one.day === day)
        ?.plans.flatMap(({ start, isMoment }) =>
          start !== null && !isMoment && start > at ? [start] : [],
        );
      start({
        gap: { day, at, until: next?.length ? Math.min(...next) : null },
      });
    },
    credits: (weatherFor || noTown) && (
      <p className={styles.credits}>
        {noTown &&
          `Weather needs a town in ${noTown}. Add where you’re staying. `}
        {weatherFor && (
          <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
            Weather for {weatherFor}: Open-Meteo
          </a>
        )}
      </p>
    ),
  };

  const columns = useRef<ColumnsHandle>(null);
  const first = days.findIndex(({ day }) => day === view.day);
  const plans = useMemo(
    () =>
      savedDays.flatMap(({ plans }) =>
        plans.filter(({ key, id }) => key === id),
      ),
    [savedDays],
  );
  const length = daysBetween(trip.start_date, trip.end_date) + 1;
  const isOn = today && trip.start_date <= today && today <= trip.end_date;
  const isAll = across === days.length;
  // A phone has no room for all of them: the others are a swipe away.
  const shown = isRows ? across : Math.min(across, mostAcross(isPhone, width));
  const isSliding = shown < days.length;
  const from = Math.max(
    0,
    Math.min(
      days.findIndex(({ day }) => day === left),
      days.length - shown,
    ),
  );
  const inTitle = days.slice(from, from + shown);
  return (
    <div className={styles.calendar} data-wide>
      <TitleStrip
        menu={menu}
        title={
          <>
            <span className="md:hidden">{trip.name}</span>
            <span className="max-md:hidden">
              {isSliding
                ? datesInFull(inTitle[0].day, inTitle[inTitle.length - 1].day)
                : datesInFull(trip.start_date, trip.end_date)}
            </span>
          </>
        }
        letters={trip.name.length}
        turn={
          isRows || !isSliding || isPhone
            ? undefined
            : {
                before: {
                  label: "Earlier days",
                  onPick: () => columns.current?.turn(-1),
                },
                after: {
                  label: "Later days",
                  onPick: () => columns.current?.turn(1),
                },
              }
        }
        below={
          isOn && !isRows ? (
            <Countdown
              start={trip.start_date}
              end={trip.end_date}
              nowOnServer={nowOnServer}
            />
          ) : (
            <span className="as-typed min-w-0 truncate">
              {formatDays(trip.start_date, trip.end_date)}
            </span>
          )
        }
        beside={
          isOn ? (
            <Countdown
              start={trip.start_date}
              end={trip.end_date}
              nowOnServer={nowOnServer}
            />
          ) : (
            `${length} ${length === 1 ? "day" : "days"}`
          )
        }
        isBesideShort
        tools={tools}
        zoom={{
          spaceKey,
          trip,
          look: "calendar",
          days: level,
          levels,
          onPick: goTo,
        }}
        add={add}
      />
      <p className="sr-only" aria-live="polite">
        {isSliding
          ? `Showing ${shown} days from ${formatWeekday(inTitle[0].day)}, ${formatMonthDay(inTitle[0].day)}`
          : "Showing the whole trip"}
      </p>
      {isRows ? (
        <Rows facts={facts} openOn={openOn || isOn ? view.day : null} />
      ) : (
        <Columns
          key={`${across} ${view.day}`}
          ref={columns}
          facts={facts}
          across={shown}
          first={Math.max(0, Math.min(first, days.length - shown))}
          onDay={onDay}
          onMove={move}
        />
      )}
      {isAll && <OpenThings open={findOpen(days, facts.isUrgent)} />}
      <ShowAdded plans={plans} days={isRows ? "rows" : `${across}`} />
    </div>
  );
}

const month = new Intl.DateTimeFormat("en-US", {
  month: "long",
  timeZone: "UTC",
});

/** "June 12 to 19", or "June 28 to July 4". */
function datesInFull(from: string, to: string): string {
  const [first, last] = [from, to].map((day) => ({
    month: month.format(new Date(`${day}T00:00:00Z`)),
    date: Number(day.slice(8)),
  }));
  const start = `${first.month} ${first.date}`;
  if (from === to) return start;
  return first.month === last.month
    ? `${start} to ${last.date}`
    : `${start} to ${last.month} ${last.date}`;
}
