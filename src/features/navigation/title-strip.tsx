import { ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatWeekday } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { BackArrow } from "./back-arrow";
import {
  LONG_NAME,
  SHORT_NAME,
  TITLE_BAR,
  threeParts,
} from "./title-bar-style";
import { type MenuProps, TitleMenu } from "./trip-menus";
import { type Zoom, ZoomButtons, zoomWords } from "./trip-tools";

/**
 * What lies next to the thing in the title: the day before, the next bag.
 * `href` when it is a page to go to, `onPick` when the page changes in place.
 */
export type Beside = {
  /** Short, for beside the title. Left out, it is an arrow. */
  name?: string;
  /** The whole of it, read out: "The day after, Sunday". */
  label: string;
  /** Drawn in place of the name and the arrow, such as two people's faces. */
  picture?: ReactNode;
} & (
  | { href: string; onPick?: undefined }
  | { onPick: () => void; href?: undefined }
);

export type Turn = {
  before?: Beside;
  after?: Beside;
  /**
   * For a page about one thing, such as a look or a bag. On a phone an arrow
   * beside its name reads as the way back, so there it is one: it leads to
   * `back`, and the things next door are named from tablet width up.
   */
  isOne?: boolean;
  /** All the looks, all the bags. The one that holds them all has none. */
  back?: { label: string; href: string };
  /**
   * For a page that is swiped and has arrows of its own. The names stand
   * beside the title only where all of them fit, which a phone is too small
   * for, and an arrow never takes their place.
   */
  onlyNames?: boolean;
  /**
   * What a tap on the name itself does, for a page about one thing with a
   * panel of its own: a button that fills its parent. On a phone the line
   * under the name goes on opening the menu.
   */
  onName?: ReactNode;
};

/** What a page is narrowed to, "Food only", and the address of all of it. */
export type OnlyShown = { label: string; all: string };

/** The day next door, named short and read out in full. */
export function besideDay(which: "before" | "after", day: string) {
  const name = formatWeekday(day);
  return { name: name.slice(0, 3), label: `The day ${which}, ${name}` };
}

/** "Saturday", or "Sat" where a very small phone has no room for it. */
export function StripDay({ day }: { day: string }) {
  const name = formatWeekday(day);
  return (
    <>
      <span className="max-[359px]:hidden">{name}</span>
      <span className="min-[360px]:hidden">{name.slice(0, 3)}</span>
    </>
  );
}

/**
 * How the strip at the top of a trip's pages looks. `TitleBar` gathers what
 * it says and draws it from the server. A page whose day changes under the
 * finger draws it itself, from the browser, with the same pieces: it passes
 * `menu` on from `tripMenu` and gives `turn` an `onPick`.
 */
export function TitleStrip({
  menu,
  title,
  letters = typeof title === "string" ? title.length : 0,
  below,
  belowFirst,
  beside,
  isBesideShort = false,
  only,
  turn,
  scrolls = false,
  onlyPhone = scrolls,
  tools,
  view,
  zoom,
  notice,
  add,
}: {
  /** What a tap on the title opens. */
  menu: MenuProps;
  title: ReactNode;
  /** How long it is, for a title that is not plain text. */
  letters?: number;
  /** The small line under the title on a phone. */
  below: ReactNode;
  /** Stands before it where both fit whole, and is left out where not. */
  belowFirst?: ReactNode;
  /** The small fact after the title from tablet width up. */
  beside?: ReactNode;
  /** It is one word, such as a name, so it fits where a sentence would not. */
  isBesideShort?: boolean;
  /** Takes the place of the small line and fact, with an X to show it all. */
  only?: OnlyShown;
  /** What lies on either side of the title, if it is one of several. */
  turn?: Turn;
  /**
   * The page scrolls on from one day to the next and names each as it comes,
   * so the strip keeps its shape from day to day: arrows beside the name,
   * none on the smallest phones, and no names at all in the wide bar.
   */
  scrolls?: boolean;
  /** The wide bar already says this title, so it is only read out there. */
  onlyPhone?: boolean;
  /** How to look at the page: `TripTools`, or the page's View button. */
  tools?: ReactNode;
  /**
   * `TripTools` on the trip's own views, in place of `tools`. On a phone the
   * strip then says three things: the trip at the left, the view you are in
   * in the middle, and at the right what to settle and the plus.
   */
  view?: ReactNode;
  /**
   * For a look at the trip that can come closer by. The two buttons are in
   * the strip where it is wide, and on a phone at the right of the bottom
   * menu, on its line, in reach of a thumb.
   */
  zoom?: Zoom;
  /** What is still to settle, as one small button. Nothing when all is. */
  notice?: ReactNode;
  /** The page's `AddButton`. */
  add?: ReactNode;
}) {
  const isCut = [turn?.before, turn?.after].some(
    (next) => next?.name && next.name.length > BESIDE_LETTERS,
  );
  // On a page that turns by itself the names may be anything someone typed.
  // Long ones share the room of a wide screen, each cut off with dots.
  const isCrowded = turn?.onlyNames && (isCut || letters > LONG_NAME);
  const isLong = turn !== undefined && !isCrowded && letters > LONG_NAME;
  // Nothing stands beside the title on a phone.
  const hasRoom = !turn || turn.onlyNames || turn.isOne;
  const arrows = isCrowded
    ? "never"
    : isLong || isCut
      ? "always"
      : scrolls ||
          (turn && isTooWide(letters, turn, zoom ? ROOM_BY_SWITCH : ROOM))
        ? "narrow"
        : "small";
  const besideName = isCrowded ? "max-xl:hidden" : "max-md:hidden";
  const isHidden = turn?.onlyNames || turn?.isOne;
  // Faces are never hidden: on a phone they are the only way to the other
  // person's looks.
  const hides = ({ picture }: Beside) =>
    isHidden && !picture ? besideName : undefined;
  // On a phone every bit counts once the way next door is an arrow.
  const isTight = arrows !== "small";
  // The calendar says how many days it shows, in the corner of a wide screen.
  const isCornered = zoom?.look === "calendar";
  // Says the title opens: the menu's button lies over all of it.
  const opens = (
    <ChevronDown className="size-3.5 shrink-0 md:hidden" aria-hidden />
  );
  const titled = (
    <>
      {turn?.back && (
        <BackArrow
          {...turn.back}
          className={cn(BESIDE_TITLE, NARROW, "md:hidden")}
        />
      )}
      {turn?.before && (
        <Neighbour
          side="before"
          to={turn.before}
          arrows={arrows}
          gives={scrolls}
          className={hides(turn.before)}
        />
      )}
      <div className={`relative min-w-0 ${hasRoom ? "max-md:flex-1" : ""}`}>
        <h1
          className={cn(
            // One line, whatever someone typed: a taller strip covers the
            // page. A long name is smaller, so that more of it shows.
            "as-typed truncate font-display text-2xl leading-7 italic",
            letters > (view ? SHORT_NAME : LONG_NAME) && "max-md:text-xl",
            onlyPhone && "max-[359px]:text-lg",
            onlyPhone && "md:sr-only",
            isLong &&
              "md:max-w-40 lg:max-w-52 min-[69rem]:max-w-72 2xl:max-w-96",
            isCrowded && "md:max-w-28 lg:max-w-44 xl:max-w-60 2xl:max-w-96",
          )}
        >
          {title}
        </h1>
        <p
          className={`flex items-center gap-1 text-xs leading-4 font-medium text-muted-foreground ${isCrowded ? "xl:hidden" : "md:hidden"}`}
        >
          {only ? (
            <ShowAll {...only} />
          ) : belowFirst ? (
            // From the right, so what doesn't fit wraps out of sight.
            <span className="flex h-4 min-w-0 flex-row-reverse flex-wrap items-center justify-end gap-x-1 overflow-hidden">
              {opens}
              {below}
              {belowFirst}
            </span>
          ) : (
            <>
              {below}
              {opens}
            </>
          )}
        </p>
        <TitleMenu {...menu} />
        {turn?.onName && (
          <div className="absolute -inset-x-1.5 -top-1.5 h-8.5 md:-top-2 md:h-11">
            {turn.onName}
          </div>
        )}
      </div>
      {turn?.after && (
        <Neighbour
          side="after"
          to={turn.after}
          arrows={arrows}
          gives={scrolls}
          className={hides(turn.after)}
        />
      )}
    </>
  );
  // Pages outside the areas say their name here, and on a tablet the name needs
  // the room. So do the days of the calendar, with its zoom buttons in the same
  // bar.
  const fact = beside && (
    <span
      className={`text-sm text-muted-foreground lg:mr-2 lg:ml-1 ${isBesideShort ? "max-md:hidden" : isLong || (turn && zoom) ? "max-2xl:hidden" : zoom || isCrowded ? "max-xl:hidden" : turn || onlyPhone ? "max-md:hidden" : "max-lg:hidden"}`}
    >
      {only ? <ShowAll {...only} /> : beside}
    </span>
  );
  const strip = (
    <header
      data-wide
      data-days={turn && !scrolls ? (turn.onlyNames ? "named" : "") : undefined}
      data-corner={isCornered ? "" : undefined}
      data-middle={view ? "" : undefined}
      data-turn={turn ? "" : undefined}
      className={`${TITLE_BAR} ${view ? threeParts(letters) : ""} ${turn?.back || turn?.before?.picture || (turn?.before && !hasRoom) ? "max-md:pl-2" : ""} ${isTight && !hasRoom ? "max-md:gap-1" : ""}`}
    >
      {turn?.onlyNames ? (
        // On a wide screen the fact at the end goes first where the names
        // need the room: it wraps out of sight.
        <div className="flex min-w-0 max-md:flex-1 md:h-11 md:flex-wrap md:items-center md:overflow-hidden xl:max-w-[calc(100vw-54rem)]">
          <div className="flex max-w-full min-w-0 items-center gap-1.5 max-md:flex-1">
            {titled}
          </div>
          {fact}
        </div>
      ) : (
        <>
          {titled}
          {fact}
        </>
      )}
      {(tools || view || zoom || notice || add) && (
        <div
          className={cn(
            "ml-auto flex shrink-0 items-center gap-1.5",
            view && "max-md:contents",
          )}
        >
          {view ?? tools}
          {zoom && !isCornered && (
            <ZoomButtons {...zoom} className="max-md:hidden" />
          )}
          <div className="flex items-center gap-1.5 justify-self-end">
            {notice}
            {add}
          </div>
        </div>
      )}
    </header>
  );
  return zoom ? (
    <>
      {strip}
      {/* Some pages space out all that stands in them, which moves it. */}
      <ZoomButtons {...zoom} className="glass zoom-bar m-0! md:hidden" />
      {isCornered && (
        <ZoomButtons
          {...zoom}
          between={
            <span className="min-w-14 text-center text-sm font-bold">
              {zoomWords(zoom)}
            </span>
          }
          className="glass fixed right-10 bottom-2.5 z-20 rounded-2xl px-0.5 max-md:hidden"
        />
      )}
    </>
  ) : (
    strip
  );
}

/**
 * "Food only" with an X, which shows everything again. It lies on top of the
 * menu's button, so a tap on it is never a tap on the title.
 */
function ShowAll({ label, all }: OnlyShown) {
  return (
    <Link
      href={all}
      replace
      scroll={false}
      aria-label={`${label}. Show all.`}
      className="relative z-10 flex items-center gap-1 font-bold whitespace-nowrap text-foreground before:absolute before:-inset-x-2 before:-top-1 before:-bottom-3"
    >
      {label}
      <X className="size-3.5" strokeWidth={3} aria-hidden />
    </Link>
  );
}

/** About how wide a letter is in the title and in the names beside it. */
const TITLE_LETTER = 12.5;
const BESIDE_LETTER = 7.5;
/** What the View and add buttons leave for the names on a phone. */
const ROOM = 175;
/** The same beside the switch between two looks, which is wider. */
const ROOM_BY_SWITCH = 140;
/** Longer than this, the name next door would be cut off: an arrow says it. */
const BESIDE_LETTERS = 9;

/** Whether the names beside a long one would leave it cut off on a phone. */
function isTooWide(letters: number, { before, after }: Turn, room: number) {
  const beside = (before?.name?.length ?? 0) + (after?.name?.length ?? 0);
  return letters * TITLE_LETTER + beside * BESIDE_LETTER > room;
}

/** Where the way next door is an arrow, and where it is a name. */
const ARROWS = {
  small: { name: "max-[389px]:hidden", arrow: "min-[390px]:hidden" },
  narrow: { name: "max-lg:hidden", arrow: "lg:hidden" },
  always: { name: "hidden", arrow: "" },
  never: { name: "xl:max-w-28 2xl:max-w-36", arrow: "hidden" },
};

/** Narrow, so the title fits, but as wide as a thumb needs to the touch. */
const BESIDE_TITLE =
  "relative z-1 grid min-h-11 min-w-8 shrink-0 cursor-pointer place-items-center rounded-xl px-1 text-sm font-semibold text-muted-foreground after:absolute after:-inset-x-1.5 after:inset-y-0 hover:bg-accent hover:text-foreground md:px-1.5";
/** Narrower still on a phone, where the name is an arrow. */
const NARROW = "max-md:w-7 max-md:min-w-7 max-md:px-0 max-md:after:-inset-x-2";

/**
 * The day or bag next door, by a short name. On a small phone, or beside a
 * long name that needs the room, it is an arrow.
 */
function Neighbour({
  side,
  to,
  arrows,
  gives,
  className,
}: {
  side: "before" | "after";
  to: Beside;
  arrows: keyof typeof ARROWS;
  /** It gives way where the room is short; see `scrolls`. */
  gives: boolean;
  className?: string;
}) {
  const Arrow = side === "before" ? ChevronLeft : ChevronRight;
  const shared = {
    "aria-label": to.label,
    className: cn(
      BESIDE_TITLE,
      arrows !== "small" && !to.picture && NARROW,
      gives && "max-[359px]:hidden md:hidden",
      to.picture && "relative h-11 w-13 px-0 md:px-0",
      className,
    ),
  };
  const inside = to.picture ?? (
    <>
      {to.name && (
        <span className={cn("max-w-20 truncate", ARROWS[arrows].name)}>
          {to.name}
        </span>
      )}
      <Arrow
        className={`size-5 ${to.name ? ARROWS[arrows].arrow : ""}`}
        aria-hidden
      />
    </>
  );
  return to.href === undefined ? (
    <button type="button" onClick={to.onPick} {...shared}>
      {inside}
    </button>
  ) : (
    <Link href={to.href} replace scroll={false} {...shared}>
      {inside}
    </Link>
  );
}
