import { type ReactNode, Suspense } from "react";
import { getTrip } from "@/features/trips/queries";
import { formatDays, formatMonthDay } from "@/lib/dates";
import { visitorNow } from "@/lib/visitor-clock";
import { Countdown } from "./countdown";
import { tripMenu } from "./queries";
import {
  besideDay,
  type OnlyShown,
  StripDay,
  TitleStrip,
  type Turn,
} from "./title-strip";
import type { Days, Look } from "./trip-views";

/** For a page about one day: the day, and the way to the ones beside it. */
export type DayTurn = {
  day: string;
  earlier?: { day: string; href: string };
  later?: { day: string; href: string };
};

/** For a page about one of several things, such as a bag, in the same way. */
export type OneOf = Omit<Turn, "isOne"> & { name: string };

/** Pages the bar already names on a wide screen, so the strip need not. */
const AREAS = ["Trip", "Bookings", "Outfits", "Packing"];

/**
 * The one strip at the top of every page of a trip: which page or day this
 * is, how far away it is, then the page's View button and the one button
 * that adds. It floats over the page and stays in reach while it scrolls.
 *
 * On a phone it is a bar of its own, and a tap on the title opens everything
 * that is not one of the areas. From tablet width up it is the right end of
 * the one bar at the top, whose left end is the trip and its areas.
 */
export async function TitleBar({
  spaceKey,
  tripId,
  title = "Trip",
  line,
  whose,
  only,
  days,
  one,
  tools,
  view,
  zoom,
  notice,
  add,
}: {
  spaceKey: string;
  tripId: string;
  /** Left out on the views of the trip, which go by the trip's own name. */
  title?: string;
  /** Said under the title on a phone, in place of the dates and countdown. */
  line?: string;
  /**
   * Whose thing this is, where there are more people: first in the line on a
   * phone, and beside the title in place of the countdown from tablet up.
   */
  whose?: string;
  /** While a page is narrowed to some of its things: which, and the way back. */
  only?: OnlyShown;
  /** Puts a day in the title's place, with its neighbours either side. */
  days?: DayTurn;
  /** The same for a page about one bag, or anything else with neighbours. */
  one?: OneOf;
  /** How to look at the page: `TripTools`, or the page's View button. */
  tools?: ReactNode;
  /** `TripTools` on one of the trip's own views, in place of `tools`. */
  view?: ReactNode;
  /** For a look at the trip: how many days it shows now. */
  zoom?: { look: Look; days: Days };
  /** What is still to settle, as one small button. */
  notice?: ReactNode;
  /** An `AddButton` that names what it adds here. */
  add?: ReactNode;
}) {
  const [trip, menu] = await Promise.all([
    getTrip(spaceKey, tripId),
    tripMenu(spaceKey, tripId),
  ]);
  const onTrip = title === "Trip" && !one && !days;
  // The one part that needs the clock, so the rest can be ready before a tap.
  const countdown = (
    <Suspense fallback={null}>
      <CountdownNow
        start={days?.day ?? trip.start_date}
        end={days?.day ?? trip.end_date}
      />
    </Suspense>
  );
  const small = days
    ? formatMonthDay(days.day)
    : onTrip
      ? formatDays(trip.start_date, trip.end_date)
      : trip.name;

  return (
    <TitleStrip
      menu={menu}
      title={
        one ? (
          one.name
        ) : days ? (
          <StripDay day={days.day} />
        ) : onTrip ? (
          trip.name
        ) : (
          title
        )
      }
      onlyPhone={!one && !days && AREAS.includes(title)}
      turn={
        (one && { ...one, isOne: true }) ??
        (days && {
          before: days.earlier && {
            ...besideDay("before", days.earlier.day),
            href: days.earlier.href,
          },
          after: days.later && {
            ...besideDay("after", days.later.day),
            href: days.later.href,
          },
        })
      }
      below={
        line || whose ? (
          <span className="as-typed min-w-0 truncate">
            {whose && <b className="font-bold text-foreground">{whose}</b>}
            {whose && line && " · "}
            {line}
          </span>
        ) : (
          countdown
        )
      }
      belowFirst={
        !line && !whose && <span className="as-typed">{small} ·</span>
      }
      beside={
        whose ? <b className="font-bold text-foreground">{whose}</b> : countdown
      }
      isBesideShort={Boolean(whose)}
      only={only}
      tools={tools}
      view={view}
      zoom={zoom && { spaceKey, trip, ...zoom }}
      notice={notice}
      add={add}
    />
  );
}

async function CountdownNow(trip: { start: string; end: string }) {
  return <Countdown {...trip} nowOnServer={await visitorNow()} />;
}
