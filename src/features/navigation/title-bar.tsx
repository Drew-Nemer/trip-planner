import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { petsInUse } from "@/features/pets/queries";
import { listStops } from "@/features/stops/queries";
import { getTrip } from "@/features/trips/queries";
import { formatDays, formatMonthDay, formatWeekday } from "@/lib/dates";
import { visitorNow } from "@/lib/visitor-clock";
import { Countdown } from "./countdown";
import { listTripLinks } from "./queries";
import { TITLE_BAR } from "./title-bar-style";
import { TitleMenu } from "./trip-menus";

/** For a page about one day: the day, and the way to the ones beside it. */
export type DayTurn = {
  day: string;
  earlier?: { day: string; href: string };
  later?: { day: string; href: string };
};

type Beside = { name: string; label: string; href: string };

/** For a page about one of several things, such as a bag, in the same way. */
export type OneOf = { name: string; before?: Beside; after?: Beside };

/** Pages the menu already names on a wide screen, so the strip need not. */
const AREAS = ["Trip", "Plan", "Outfits", "Packing"];

/**
 * The one strip at the top of every page of a trip: which page or day this
 * is, how far away it is, then the page's View button and the one button
 * that adds. It floats over the page and stays in reach while it scrolls.
 *
 * On a phone it is a bar of its own, and a tap on the title opens everything
 * that is not one of the four areas. From tablet width up it is the right
 * end of the one bar at the top, whose left end is the trip and its areas.
 */
export async function TitleBar({
  spaceKey,
  tripId,
  title = "Trip",
  line,
  days,
  one,
  tools,
  add,
}: {
  spaceKey: string;
  tripId: string;
  /** Left out on the Trip page, which goes by the trip's own name. */
  title?: string;
  /** Said under the title on a phone, in place of the dates and countdown. */
  line?: string;
  /** Puts a day in the title's place, with its neighbours either side. */
  days?: DayTurn;
  /** The same for a page about one bag, or anything else with neighbours. */
  one?: OneOf;
  /** How to look at the page: its View button. */
  tools?: ReactNode;
  /** An `AddButton` that names what it adds here. */
  add?: ReactNode;
}) {
  const [trip, stops, trips, hasPets] = await Promise.all([
    getTrip(spaceKey, tripId),
    listStops(spaceKey, tripId),
    listTripLinks(spaceKey),
    petsInUse(spaceKey),
  ]);
  const onTrip = title === "Trip";
  const dates = formatDays(trip.start_date, trip.end_date);
  const places = stops.map((stop) => stop.place).join(", ");
  const day = days && {
    before: days.earlier && besideDay("The day before", days.earlier),
    after: days.later && besideDay("The day after", days.later),
  };
  const turn = one ?? day;
  const isLong = one !== undefined && one.name.length > LONG_NAME;
  const isCut = [one?.before, one?.after].some(
    (next) => next && next.name.length > BESIDE_LETTERS,
  );
  const arrows =
    isLong || isCut ? "always" : one && isTooWide(one) ? "narrow" : "small";
  // The one part that needs the clock, so the rest can be ready before a tap.
  const countdown = (
    <Suspense fallback={null}>
      <CountdownNow
        start={days?.day ?? trip.start_date}
        end={days?.day ?? trip.end_date}
      />
    </Suspense>
  );

  return (
    <header
      data-wide
      data-days={turn ? "" : undefined}
      className={`${TITLE_BAR} ${turn ? "max-md:pl-2" : ""}`}
    >
      {turn?.before && (
        <Neighbour side="before" to={turn.before} arrows={arrows} />
      )}
      <div className={`relative min-w-0 ${turn ? "" : "max-md:flex-1"}`}>
        <h1
          className={
            turn
              ? `as-typed truncate font-display text-2xl leading-7 italic ${isLong ? "md:max-w-40 2xl:max-w-80" : ""}`
              : `truncate font-display text-2xl leading-7 ${
                  onTrip ? "as-typed italic" : ""
                } ${AREAS.includes(title) ? "md:sr-only" : ""}`
          }
        >
          {one ? (
            one.name
          ) : days ? (
            <DayName day={days.day} />
          ) : onTrip ? (
            trip.name
          ) : (
            title
          )}
        </h1>
        <p className="flex items-center gap-1 text-xs leading-4 font-medium text-muted-foreground md:hidden">
          {/* The smallest phones keep the countdown and drop the rest. */}
          <span
            className={`as-typed min-w-0 truncate ${onTrip || line ? "" : "max-[359px]:hidden"}`}
          >
            {line
              ? line
              : days
                ? formatMonthDay(days.day)
                : onTrip
                  ? `${dates}${places && ` · ${places}`}`
                  : trip.name}
          </span>
          {!line && (
            <>
              <span aria-hidden className={onTrip ? "" : "max-[359px]:hidden"}>
                ·
              </span>
              {countdown}
            </>
          )}
          {/* Says the title opens: the menu's button lies over all of it. */}
          <ChevronDown className="size-3.5 shrink-0" aria-hidden />
        </p>
        <TitleMenu
          spaceKey={spaceKey}
          tripId={trip.id}
          trips={trips}
          hasPets={hasPets}
        />
      </div>
      {turn?.after && (
        <Neighbour side="after" to={turn.after} arrows={arrows} />
      )}
      {/* Pages outside the four areas say their name here, and on a tablet
          the name needs the room. So does the name of a look or a bag. */}
      <span
        className={`text-sm text-muted-foreground lg:mr-2 lg:ml-1 ${isLong ? "max-2xl:hidden" : turn || AREAS.includes(title) ? "max-md:hidden" : "max-lg:hidden"}`}
      >
        {countdown}
      </span>
      {(tools || add) && (
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {tools}
          {add}
        </div>
      )}
    </header>
  );
}

async function CountdownNow(trip: { start: string; end: string }) {
  return <Countdown {...trip} nowOnServer={await visitorNow()} />;
}

/** "Saturday", or "Sat" where a very small phone has no room for it. */
function DayName({ day }: { day: string }) {
  const name = formatWeekday(day);
  return (
    <>
      <span className="max-[359px]:hidden">{name}</span>
      <span className="min-[360px]:hidden">{name.slice(0, 3)}</span>
    </>
  );
}

function besideDay(which: string, to: { day: string; href: string }): Beside {
  const name = formatWeekday(to.day);
  return { name: name.slice(0, 3), label: `${which}, ${name}`, href: to.href };
}

/** About how wide a letter is in the title and in the names beside it. */
const TITLE_LETTER = 12.5;
const BESIDE_LETTER = 7.5;
/** What the View and add buttons leave for the names on a phone. */
const ROOM = 175;
/** Longer than this, a name needs its neighbours' room on a computer too. */
const LONG_NAME = 14;
/** Longer than this, the name next door would be cut off: an arrow says it. */
const BESIDE_LETTERS = 9;

/** Whether the names beside a long one would leave it cut off on a phone. */
function isTooWide({ name, before, after }: OneOf) {
  const beside = (before?.name.length ?? 0) + (after?.name.length ?? 0);
  return name.length * TITLE_LETTER + beside * BESIDE_LETTER > ROOM;
}

/** Where the way next door is an arrow, and where it is a name. */
const ARROWS = {
  small: { name: "max-[389px]:hidden", arrow: "min-[390px]:hidden" },
  narrow: { name: "max-lg:hidden", arrow: "lg:hidden" },
  always: { name: "hidden", arrow: "" },
};

/**
 * The day or bag next door, by a short name. On a small phone, or beside a
 * long name that needs the room, it is an arrow.
 */
function Neighbour({
  side,
  to,
  arrows,
}: {
  side: "before" | "after";
  to: Beside;
  arrows: keyof typeof ARROWS;
}) {
  const Arrow = side === "before" ? ChevronLeft : ChevronRight;
  return (
    <Link
      href={to.href}
      replace
      scroll={false}
      aria-label={to.label}
      className="grid min-h-11 shrink-0 place-items-center rounded-xl px-1 text-sm font-semibold text-muted-foreground hover:bg-accent hover:text-foreground md:px-1.5"
    >
      <span className={`max-w-20 truncate ${ARROWS[arrows].name}`}>
        {to.name}
      </span>
      <Arrow className={`size-5 ${ARROWS[arrows].arrow}`} aria-hidden />
    </Link>
  );
}
