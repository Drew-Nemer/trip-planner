import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AREA_ICONS } from "@/components/icons";
import { VIEW_VALUES, VIEWS, type View } from "./layout";
import { ViewButton, type ViewChoice } from "./view-button";
import type { PlanView } from "./view-pictures";

const TRACK =
  "inline-flex shrink-0 rounded-full border border-glass-border bg-glass-strong p-1";
const SEGMENT =
  "inline-flex min-h-9 min-w-9 items-center justify-center gap-1 rounded-full px-1 text-[13px] font-medium whitespace-nowrap transition-colors min-[375px]:px-1.5 min-[400px]:px-2.5 sm:px-3 sm:text-sm";
const ON = "bg-primary text-primary-foreground";
const OFF = "text-muted-foreground hover:text-foreground";

/**
 * Every way of looking at the plan behind one button: as a list, as the
 * board, or as a calendar of one day, three, a week or the whole trip. Each
 * choice is a link, so the view is part of the address.
 */
export function PlanViewSwitch({
  current,
  listHref,
  boardHref,
  viewHref,
}: {
  current: PlanView;
  listHref: string;
  /** Left out, the board is not offered. */
  boardHref?: string;
  viewHref: (view: View) => string;
}) {
  // Between calendar views Back leaves the calendar instead of replaying
  // every view tried. The list and the board are pages of their own.
  const onCalendar = current !== "list" && current !== "board";
  const choices: ViewChoice[] = [
    { value: "list", label: "List", href: listHref, push: true },
    ...(boardHref
      ? [
          {
            value: "board" as const,
            label: "Board",
            href: boardHref,
            push: true,
          },
        ]
      : []),
    ...VIEW_VALUES.map((view) => ({
      value: view,
      label: VIEWS[view].label,
      href: viewHref(view),
      push: !onCalendar,
    })),
  ];
  return <ViewButton current={current} choices={choices} />;
}

/**
 * The calendar's one line of controls: how to look at the plan, whether
 * outfits are laid beside it, and the way to other days. Nothing that can
 * be pressed lives anywhere else above the calendar.
 */
export function CalendarToolbar({
  view,
  listHref,
  boardHref,
  viewHref,
  outfits,
  earlier,
  later,
  children,
}: {
  view: View;
  listHref: string;
  boardHref?: string;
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
      <PlanViewSwitch
        current={view}
        listHref={listHref}
        boardHref={boardHref}
        viewHref={viewHref}
      />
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
