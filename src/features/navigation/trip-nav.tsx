"use client";

import {
  CalendarDays,
  CircleHelp,
  House,
  LayoutGrid,
  ListChecks,
  type LucideIcon,
  PawPrint,
  Settings2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AREA_ICONS, DressForm } from "@/components/icons";
import { HelpButton } from "@/features/guide/help-button";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import type { TripLink } from "./queries";
import { TripSwitcher } from "./trip-menus";
import { openTripSettings } from "./trip-settings";

type Destination = {
  href: string;
  label: string;
  /** For the slim rail on a tablet, when the label is long. */
  short?: string;
  icon: LucideIcon;
  current: boolean;
};

/**
 * How you move around a trip. Its four areas are the four levels of a trip:
 * the big picture, what you will do, what you will wear and what you bring.
 * On a phone they are a floating bar within thumb reach, on a tablet a slim
 * rail, and on a computer a side menu that also switches trips.
 */
export function TripNav({
  spaceKey,
  tripId,
  tripName,
  trips,
  hasPets,
  dressHref,
}: {
  spaceKey: string;
  tripId: string;
  tripName: string;
  trips: TripLink[];
  /** Whether the household has any pets to arrange care for. */
  hasPets: boolean;
  /** Straight to the figure: the first outfit, or where one is named. */
  dressHref: string;
}) {
  const pathname = usePathname();
  const at = (href: string) => pathname === href;
  const within = (href: string) => at(href) || pathname.startsWith(`${href}/`);

  const areas: Destination[] = [
    {
      href: routes.overview(spaceKey, tripId),
      label: "Overview",
      icon: House,
      current: at(routes.overview(spaceKey, tripId)),
    },
    {
      href: routes.trip(spaceKey, tripId),
      label: "Plan",
      icon: CalendarDays,
      // The calendar is another view of the plan.
      current:
        at(routes.trip(spaceKey, tripId)) ||
        within(`${routes.trip(spaceKey, tripId)}/schedule`),
    },
    {
      href: routes.outfits(spaceKey, tripId),
      label: "Outfits",
      icon: AREA_ICONS.outfits,
      current: within(routes.outfits(spaceKey, tripId)),
    },
    {
      href: routes.packing(spaceKey, tripId),
      label: "Packing",
      icon: AREA_ICONS.packing,
      current: within(routes.packing(spaceKey, tripId)),
    },
  ];
  const todos: Destination = {
    href: routes.todos(spaceKey, tripId),
    label: "To-dos",
    icon: ListChecks,
    current: at(routes.todos(spaceKey, tripId)),
  };
  const pets: Destination = {
    href: routes.pets(spaceKey, tripId),
    label: "Pets",
    icon: PawPrint,
    current: at(routes.pets(spaceKey, tripId)),
  };
  const household: Destination[] = [
    {
      href: `${routes.space(spaceKey)}#people`,
      label: "People and invite",
      short: "People",
      icon: Users,
      current: false,
    },
    {
      href: routes.space(spaceKey),
      label: "All trips",
      short: "Trips",
      icon: LayoutGrid,
      current: false,
    },
  ];

  return (
    <>
      <nav
        aria-label="Trip areas"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:hidden"
      >
        <ul
          data-tour="nav-areas"
          className="glass pointer-events-auto mx-auto flex max-w-md gap-1 rounded-full p-1.5"
        >
          {areas.map(({ href, label, icon: Icon, current }) => (
            <li key={href} className="min-w-0 flex-1">
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "label-tiny flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-full transition-colors",
                  current
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground",
                )}
              >
                <Icon className="size-5" aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <aside className="glass fixed top-3 bottom-3 left-3 z-20 hidden w-20 flex-col gap-2 overflow-y-auto rounded-[1.75rem] p-2 sm:flex lg:w-64 lg:p-3">
        <TripSwitcher
          spaceKey={spaceKey}
          tripId={tripId}
          tripName={tripName}
          trips={trips}
        />
        <nav aria-label="Trip areas" className="flex flex-1 flex-col gap-1">
          {/* One box round the four areas, for the tour to point at. */}
          <div
            data-tour="nav-areas"
            data-tour-side="right"
            className="flex flex-col gap-1"
          >
            {areas.map((area) => (
              <SideLink key={area.href} {...area} />
            ))}
          </div>
          <SideLink
            href={dressHref}
            label="Dress the figure"
            short="Dress"
            icon={DressForm}
            current={pathname.startsWith(
              `${routes.outfits(spaceKey, tripId)}/`,
            )}
          />
          <span aria-hidden className="mx-3 my-1.5 h-px shrink-0 bg-border" />
          <SideLink {...todos} />
          {hasPets && <SideLink {...pets} />}
        </nav>
        <nav aria-label="Household" className="flex flex-col gap-1">
          {household.map((link) => (
            <SideLink key={link.href} {...link} />
          ))}
          <button
            type="button"
            onClick={openTripSettings}
            className={SIDE_BUTTON}
          >
            <Settings2 className="size-5 shrink-0" aria-hidden />
            <span className="lg:hidden" aria-hidden>
              Settings
            </span>
            <span className="sr-only lg:not-sr-only">Trip settings</span>
          </button>
          <HelpButton
            data-tour="help"
            data-tour-side="right"
            className={SIDE_BUTTON}
          >
            <CircleHelp className="size-5 shrink-0" aria-hidden />
            Help
          </HelpButton>
        </nav>
      </aside>
    </>
  );
}

/** A row of the side menu that opens something in place, not a link. */
const SIDE_BUTTON =
  "flex min-h-14 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-center text-[11px] font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-left lg:text-sm";

/** A row of the side menu, which is an icon over a word on the slim rail. */
function SideLink({ href, label, short, icon: Icon, current }: Destination) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={cn(
        "flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-center text-[11px] font-semibold transition-colors lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-left lg:text-sm",
        current
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:bg-accent hover:text-foreground",
      )}
    >
      <Icon className="size-5 shrink-0" aria-hidden />
      {short ? (
        <>
          <span className="lg:hidden" aria-hidden>
            {short}
          </span>
          <span className="sr-only lg:not-sr-only">{label}</span>
        </>
      ) : (
        label
      )}
    </Link>
  );
}
