import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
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
  named = false,
  below,
  beside,
  turn: sides,
  onlyPhone = false,
  tools,
  zoom,
  add,
}: {
  /** What a tap on the title opens. */
  menu: MenuProps;
  title: ReactNode;
  /** A name someone chose, or a day: set in the title typeface's italic. */
  named?: boolean;
  /** The small line under the title on a phone. */
  below: ReactNode;
  /** The small fact after the title from tablet width up. */
  beside?: ReactNode;
  /** What lies on either side of the title, if it is one of several. */
  turn?: Turn;
  /** The wide bar already says this title, so it is only read out there. */
  onlyPhone?: boolean;
  /** How to look at the page: `TripTools`, or the page's View button. */
  tools?: ReactNode;
  /**
   * For a look at the trip that can come closer by. The two buttons are in
   * the strip where it is wide, and float in reach of a thumb on a phone.
   */
  zoom?: Zoom;
  /** An `AddButton` that names what it adds here. */
  add?: ReactNode;
}) {
  const name = typeof title === "string" ? title : "";
  const isCut = [sides?.before, sides?.after].some(
    (next) => next?.name && next.name.length > BESIDE_LETTERS,
  );
  const fits = !isCut && name.length <= LONG_NAME;
  const turn = sides?.onlyNames && !fits ? undefined : sides;
  const isLong = turn !== undefined && name.length > LONG_NAME;
  // Then the page's title is all there is, and it can be anything someone
  // typed: smaller, on two lines or with the time under it, it still reads.
  const isStacked = sides?.onlyNames && !fits;
  // Nothing stands beside the title on a phone.
  const alone = !turn || turn.onlyNames;
  const arrows =
    isLong || isCut
      ? "always"
      : turn && isTooWide(name, turn)
        ? "narrow"
        : "small";
  const strip = (
    <header
      data-wide
      data-days={turn ? "" : undefined}
      className={`${TITLE_BAR} ${turn?.before && !alone ? "max-md:pl-2" : ""}`}
    >
      {turn?.before && (
        <Neighbour
          side="before"
          to={turn.before}
          arrows={arrows}
          onlyWide={turn.onlyNames}
        />
      )}
      <div className={`relative min-w-0 ${alone ? "max-md:flex-1" : ""}`}>
        <h1
          className={cn(
            "font-display text-2xl leading-7",
            named && "as-typed italic",
            onlyPhone && "md:sr-only",
            isLong && "md:max-w-40 2xl:max-w-80",
            // A long name of a trip takes two lines on a phone, in the type
            // that still reads at that size, rather than lose its end.
            isStacked
              ? "line-clamp-2 font-sans text-[15px] leading-4.5 font-bold not-italic md:max-xl:line-clamp-1 md:max-w-24 lg:max-w-40 xl:max-w-60 2xl:max-w-96"
              : alone && name.length > LONG_NAME
                ? "max-md:line-clamp-2 max-md:font-sans max-md:text-[15px] max-md:leading-4.5 max-md:font-bold max-md:not-italic md:truncate"
                : "truncate",
          )}
        >
          {title}
        </h1>
        <p
          className={`flex items-center gap-1 text-xs leading-4 font-medium text-muted-foreground ${isStacked ? "xl:hidden" : "md:hidden"}`}
        >
          {below}
          {/* Says the title opens: the menu's button lies over all of it. */}
          <ChevronDown className="size-3.5 shrink-0 md:hidden" aria-hidden />
        </p>
        <TitleMenu {...menu} />
      </div>
      {turn?.after && (
        <Neighbour
          side="after"
          to={turn.after}
          arrows={arrows}
          onlyWide={turn.onlyNames}
        />
      )}
      {/* Pages outside the areas say their name here, and on a tablet the
          name needs the room. */}
      {beside && (
        <span
          className={`text-sm text-muted-foreground lg:mr-2 lg:ml-1 ${isStacked ? "max-xl:hidden" : isLong ? "max-2xl:hidden" : turn || onlyPhone ? "max-md:hidden" : "max-lg:hidden"}`}
        >
          {beside}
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
        className="glass fixed right-2.5 m-0 bottom-[calc(var(--frame-bottom)+0.625rem)] z-20 rounded-2xl md:hidden"
      />
    </>
  ) : (
    strip
  );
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
function isTooWide(name: string, { before, after }: Turn) {
  const beside = (before?.name?.length ?? 0) + (after?.name?.length ?? 0);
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
  onlyWide = false,
}: {
  side: "before" | "after";
  to: Beside;
  arrows: keyof typeof ARROWS;
  onlyWide?: boolean;
}) {
  const Arrow = side === "before" ? ChevronLeft : ChevronRight;
  const shared = {
    "aria-label": to.label,
    className: `grid min-h-11 min-w-8 shrink-0 cursor-pointer place-items-center rounded-xl px-1 text-sm font-semibold text-muted-foreground hover:bg-accent hover:text-foreground md:px-1.5 ${onlyWide ? "max-md:hidden" : ""}`,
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
