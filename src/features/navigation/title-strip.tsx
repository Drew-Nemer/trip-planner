import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatWeekday } from "@/lib/dates";
import { TITLE_BAR } from "./title-bar-style";
import { type MenuProps, TitleMenu } from "./trip-menus";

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

export type Turn = { before?: Beside; after?: Beside };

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
  turn,
  onlyPhone = false,
  tools,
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
  /** How to look at the page: its View button. */
  tools?: ReactNode;
  /** An `AddButton` that names what it adds here. */
  add?: ReactNode;
}) {
  return (
    <header
      data-wide
      data-days={turn ? "" : undefined}
      className={`${TITLE_BAR} ${turn?.before ? "max-md:pl-2" : ""}`}
    >
      {turn?.before && <Neighbour side="before" to={turn.before} />}
      <div className={`relative min-w-0 ${turn ? "" : "max-md:flex-1"}`}>
        <h1
          className={`truncate font-display text-2xl leading-7 ${named ? "as-typed italic" : ""} ${onlyPhone ? "md:sr-only" : ""}`}
        >
          {title}
        </h1>
        <p className="flex items-center gap-1 text-xs leading-4 font-medium text-muted-foreground md:hidden">
          {below}
          {/* Says the title opens: the menu's button lies over all of it. */}
          <ChevronDown className="size-3.5 shrink-0" aria-hidden />
        </p>
        <TitleMenu {...menu} />
      </div>
      {turn?.after && <Neighbour side="after" to={turn.after} />}
      {/* Pages outside the areas say their name here, and on a tablet the
          name needs the room. */}
      {beside && (
        <span
          className={`text-sm text-muted-foreground lg:mr-2 lg:ml-1 ${turn || onlyPhone ? "max-md:hidden" : "max-lg:hidden"}`}
        >
          {beside}
        </span>
      )}
      {(tools || add) && (
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {tools}
          {add}
        </div>
      )}
    </header>
  );
}

/** The day or bag next door, by a short name, or an arrow on a small phone. */
function Neighbour({ side, to }: { side: "before" | "after"; to: Beside }) {
  const Arrow = side === "before" ? ChevronLeft : ChevronRight;
  const shared = {
    "aria-label": to.label,
    className:
      "grid min-h-11 min-w-8 shrink-0 cursor-pointer place-items-center rounded-xl px-1 text-sm font-semibold text-muted-foreground hover:bg-accent hover:text-foreground md:px-1.5",
  };
  const inside = (
    <>
      {to.name && (
        <span className="max-w-20 truncate max-[389px]:hidden">{to.name}</span>
      )}
      <Arrow
        className={`size-5 ${to.name ? "min-[390px]:hidden" : ""}`}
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
