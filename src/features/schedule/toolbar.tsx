import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AREA_ICONS } from "@/components/icons";
import { VIEW_VALUES, VIEWS, type View } from "./layout";
import {
  type KindChoice,
  ViewButton,
  type ViewChoice,
  ViewKinds,
  ViewLayer,
} from "./view-button";
import { type PlanView, ViewPicture } from "./view-pictures";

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
  kinds,
  outfits,
}: {
  current: PlanView;
  listHref: string;
  /** Left out, the board is not offered. */
  boardHref?: string;
  viewHref: (view: View) => string;
  /** The kinds of plan it can be narrowed to; the first shows everything. */
  kinds?: { current: string; choices: KindChoice[] };
  /** Whether outfits are laid over the plan, and the link that flips it. */
  outfits?: { on: boolean; href: string };
}) {
  const Hanger = AREA_ICONS.outfits;
  // Between calendar views Back leaves the calendar instead of replaying
  // every view tried. The list and the board are pages of their own.
  const onCalendar = current !== "list" && current !== "board";
  const choices: (Omit<ViewChoice, "picture"> & { value: PlanView })[] = [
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
  const only = kinds?.choices
    .slice(1)
    .find(({ value }) => value === kinds.current);
  return (
    <ViewButton
      tour="plan-view"
      current={current}
      only={only && { icon: only.icon, label: only.label }}
      choices={choices.map((choice) => ({
        ...choice,
        picture: <ViewPicture view={choice.value} className="" />,
      }))}
    >
      {kinds && <ViewKinds {...kinds} />}
      {outfits && (
        <ViewLayer icon={<Hanger aria-hidden />} label="Outfits" {...outfits} />
      )}
    </ViewButton>
  );
}

/**
 * The way to the calendar's other days: arrows on a phone, the strip of days
 * wherever there is room. How to look at the plan is up in the title strip.
 */
export function CalendarToolbar({
  earlier,
  later,
  children,
}: {
  /** The days before and after the ones on screen, when there are any. */
  earlier: string | null;
  later: string | null;
  /** The strip of days, and the chip for a one-person view. */
  children?: ReactNode;
}) {
  const step = (href: string | null, label: string, icon: ReactNode) =>
    href ? (
      <Link
        href={href}
        replace
        scroll={false}
        aria-label={label}
        className="grid size-11 place-items-center rounded-full text-muted-foreground hover:text-foreground"
      >
        {icon}
      </Link>
    ) : (
      <span className="grid size-11 place-items-center text-muted-foreground/35">
        {icon}
      </span>
    );

  return (
    <div className="flex items-center gap-2">
      {(earlier || later) && (
        <nav aria-label="Earlier and later days" className="flex sm:hidden">
          {step(earlier, "Earlier days", <ChevronLeft className="size-5" />)}
          {step(later, "Later days", <ChevronRight className="size-5" />)}
        </nav>
      )}
      {children}
    </div>
  );
}
