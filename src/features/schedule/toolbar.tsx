import { Check, ChevronLeft, ChevronRight, List } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AREA_ICONS } from "@/components/icons";
import { VIEW_VALUES, VIEWS, type View } from "./layout";

const TRACK =
  "inline-flex shrink-0 rounded-full border border-glass-border bg-glass-strong p-1";
const SEGMENT =
  "inline-flex min-h-9 items-center gap-1 rounded-full px-1 text-[13px] font-medium whitespace-nowrap transition-colors min-[375px]:px-1.5 min-[400px]:px-2.5 sm:px-3 sm:text-sm";
const ON = "bg-primary text-primary-foreground";
const OFF = "text-muted-foreground hover:text-foreground";

/**
 * Every way of looking at the plan in one switch: as a list, or as a
 * calendar of one day, three, a week or the whole trip. Each choice is a
 * link, so the view is part of the address and Back undoes it.
 */
export function PlanViewSwitch({
  current,
  listHref,
  viewHref,
}: {
  current: "list" | View;
  listHref: string;
  viewHref: (view: View) => string;
}) {
  return (
    <nav aria-label="Plan view" className={TRACK}>
      <Link
        href={listHref}
        aria-current={current === "list" ? "true" : undefined}
        className={`${SEGMENT} ${current === "list" ? ON : OFF}`}
      >
        <List className="size-4" aria-hidden />
        <span className="max-sm:sr-only">List</span>
      </Link>
      {VIEW_VALUES.map((view) => (
        <Link
          key={view}
          href={viewHref(view)}
          replace={current !== "list"}
          scroll={false}
          aria-current={view === current ? "true" : undefined}
          className={`${SEGMENT} ${view === current ? ON : OFF}`}
        >
          {VIEWS[view].label}
        </Link>
      ))}
    </nav>
  );
}

/**
 * The calendar's one line of controls: how to look at the plan, whether
 * outfits are laid beside it, and the way to other days. Nothing that can
 * be pressed lives anywhere else above the calendar.
 */
export function CalendarToolbar({
  view,
  listHref,
  viewHref,
  outfits,
  earlier,
  later,
  children,
}: {
  view: View;
  listHref: string;
  viewHref: (view: View) => string;
  /** Whether the outfit lanes are showing, and the link that flips it. */
  outfits: { on: boolean; href: string };
  /** The days before and after the ones on screen, when there are any. */
  earlier: string | null;
  later: string | null;
  /** The strip of days, and the chip for a one-person view. */
  children?: ReactNode;
}) {
  const Hanger = AREA_ICONS.outfits;
  const step = (href: string | null, label: string, icon: ReactNode) =>
    href ? (
      <Link
        href={href}
        replace
        scroll={false}
        aria-label={label}
        className={`grid h-9 w-7 place-items-center min-[375px]:w-8 rounded-full ${OFF}`}
      >
        {icon}
      </Link>
    ) : (
      <span className="grid h-9 w-7 place-items-center min-[375px]:w-8 text-muted-foreground/35">
        {icon}
      </span>
    );

  return (
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 sm:gap-x-2">
      <PlanViewSwitch current={view} listHref={listHref} viewHref={viewHref} />
      <span className={TRACK}>
        <Link
          href={outfits.href}
          replace
          scroll={false}
          aria-current={outfits.on ? "true" : undefined}
          aria-label={
            outfits.on ? "Outfits are showing. Hide them." : "Show outfits"
          }
          className={`${SEGMENT} ${outfits.on ? ON : OFF}`}
        >
          <Hanger className="size-4" aria-hidden />
          <span className="max-sm:hidden">Outfits</span>
          {outfits.on && (
            <Check className="size-3.5 max-sm:hidden" aria-hidden />
          )}
        </Link>
      </span>
      {(earlier || later) && (
        <nav
          aria-label="Earlier and later days"
          className={`${TRACK} sm:hidden`}
        >
          {step(earlier, "Earlier days", <ChevronLeft className="size-4" />)}
          {step(later, "Later days", <ChevronRight className="size-4" />)}
        </nav>
      )}
      {children}
    </div>
  );
}
