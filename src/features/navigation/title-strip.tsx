import { ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatWeekday } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { TITLE_BAR } from "./title-bar-style";
import { type MenuProps, TitleMenu } from "./trip-menus";
import { type Zoom, ZoomButtons } from "./trip-tools";

/**
 * What lies next to the thing in the title: the day before, the next bag.
 * `href` when it is a page to go to, `onPick` when the page changes in place.
 */
export type Beside = {
  /** Short, for beside the title. Left out, it is an arrow. */
  name?: string;
  /** The whole of it, read out: "The day after, Sunday". */
  label: string;
} & (
  | { href: string; onPick?: undefined }
  | { onPick: () => void; href?: undefined }
);

export type Turn = {
  before?: Beside;
  after?: Beside;
  /**
   * For a page that is swiped and has arrows of its own. The names stand
   * beside the title only where all of them fit, which a phone is too small
   * for, and an arrow never takes their place.
   */
  onlyNames?: boolean;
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
  named = false,
  below,
  beside,
  isBesideShort = false,
  only,
  turn: sides,
  scrolls = false,
  onlyPhone = scrolls,
  tools,
  zoom,
  add,
}: {
  /** What a tap on the title opens. */
  menu: MenuProps;
  title: ReactNode;
  /** How long it is, for a title that is not plain text. */
  letters?: number;
  /** A name someone chose, or a day: set in the title typeface's italic. */
  named?: boolean;
  /** The small line under the title on a phone. */
  below: ReactNode;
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
   * For a look at the trip that can come closer by. The two buttons are in
   * the strip where it is wide, and float in reach of a thumb on a phone,
   * plus above minus. A page with something of its own along the bottom sets
   * `--zoom-lift` to its height.
   */
  zoom?: Zoom;
  /** The page's `AddButton`. */
  add?: ReactNode;
}) {
  const isCut = [sides?.before, sides?.after].some(
    (next) => next?.name && next.name.length > BESIDE_LETTERS,
  );
  // On a page that turns by itself the title may be anything someone typed.
  // One without room for its neighbours is smaller, on two lines or with the
  // time under it, so that it still reads.
  const isAlone = sides?.onlyNames && (isCut || letters > LONG_NAME);
  const turn = isAlone ? undefined : sides;
  const isLong = turn !== undefined && letters > LONG_NAME;
  // Nothing stands beside the title on a phone.
  const hasRoom = !turn || turn.onlyNames;
  const arrows =
    isLong || isCut
      ? "always"
      : scrolls ||
          (turn && isTooWide(letters, turn, zoom ? ROOM_BY_SWITCH : ROOM))
        ? "narrow"
        : "small";
  // On a phone every bit counts once the way next door is an arrow.
  const isTight = arrows !== "small";
  const strip = (
    <header
      data-wide
      data-days={turn && !scrolls ? "" : undefined}
      className={`${TITLE_BAR} ${turn?.before && !hasRoom ? "max-md:pl-2" : ""} ${isTight && !hasRoom ? "max-md:gap-1" : ""}`}
    >
      {turn?.before && (
        <Neighbour
          side="before"
          to={turn.before}
          arrows={arrows}
          gives={scrolls}
          className={turn.onlyNames ? "max-md:hidden" : undefined}
        />
      )}
      <div className={`relative min-w-0 ${hasRoom ? "max-md:flex-1" : ""}`}>
        <h1
          className={cn(
            "font-display text-2xl leading-7",
            named && "as-typed italic",
            named && onlyPhone && "max-[359px]:text-lg",
            onlyPhone && "md:sr-only",
            isLong && "md:max-w-40 2xl:max-w-80",
            isAlone
              ? "line-clamp-2 font-sans text-[15px] leading-4.5 font-bold not-italic md:max-w-24 md:max-xl:line-clamp-1 lg:max-w-40 xl:max-w-60 2xl:max-w-96"
              : "truncate",
            // A trip's long name is set smaller on a phone, so more of it
            // fits. It stays one line: a taller strip covers the page.
            !sides &&
              letters > LONG_NAME &&
              "max-md:font-sans max-md:text-base max-md:font-bold max-md:not-italic",
          )}
        >
          {title}
        </h1>
        <p
          className={`flex items-center gap-1 text-xs leading-4 font-medium text-muted-foreground ${isAlone ? "xl:hidden" : "md:hidden"}`}
        >
          {only ? <ShowAll {...only} /> : below}
          {/* Says the title opens: the menu's button lies over all of it. */}
          {!only && (
            <ChevronDown className="size-3.5 shrink-0 md:hidden" aria-hidden />
          )}
        </p>
        <TitleMenu {...menu} />
      </div>
      {turn?.after && (
        <Neighbour
          side="after"
          to={turn.after}
          arrows={arrows}
          gives={scrolls}
          className={turn.onlyNames ? "max-md:hidden" : undefined}
        />
      )}
      {/* Pages outside the areas say their name here, and on a tablet the
          name needs the room. So do the days of the calendar, with its zoom
          buttons in the same bar. */}
      {beside && (
        <span
          className={`text-sm text-muted-foreground lg:mr-2 lg:ml-1 ${isBesideShort ? "max-md:hidden" : isLong || (turn && zoom) ? "max-2xl:hidden" : zoom || isAlone ? "max-xl:hidden" : turn || onlyPhone ? "max-md:hidden" : "max-lg:hidden"}`}
        >
          {only ? <ShowAll {...only} /> : beside}
        </span>
      )}
      {(tools || zoom || add) && (
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {tools}
          {zoom && <ZoomButtons {...zoom} className="max-md:hidden" />}
          {add}
        </div>
      )}
    </header>
  );
  return zoom ? (
    <>
      {strip}
      <ZoomButtons
        {...zoom}
        className="glass fixed right-2.5 m-0 bottom-[calc(var(--frame-bottom)+0.625rem+var(--zoom-lift,0rem))] z-20 flex-col-reverse rounded-2xl md:hidden"
      />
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
/** Longer than this, a name needs its neighbours' room on a computer too. */
const LONG_NAME = 14;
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
};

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
      "grid min-h-11 min-w-8 shrink-0 cursor-pointer place-items-center rounded-xl px-1 text-sm font-semibold text-muted-foreground hover:bg-accent hover:text-foreground md:px-1.5",
      // Narrow, so the title fits, but as wide as a thumb needs to the touch.
      arrows !== "small" &&
        "relative z-1 max-md:w-7 max-md:min-w-7 max-md:px-0 max-md:after:absolute max-md:after:-inset-x-2 max-md:after:inset-y-0",
      gives && "max-[359px]:hidden md:hidden",
      className,
    ),
  };
  const inside = (
    <>
      {to.name && (
        <span className={`max-w-20 truncate ${ARROWS[arrows].name}`}>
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
