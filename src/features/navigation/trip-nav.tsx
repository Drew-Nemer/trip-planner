"use client";

import { CalendarDays, House, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AREA_ICONS } from "@/components/icons";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { type MenuProps, TripMenu } from "./trip-menus";

type Area = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Gives the area its own deep color where it is the current one. */
  color: string;
  current: boolean;
};

/**
 * How you move around a trip. Its four areas are the four levels of a trip:
 * the big picture, what you will do, what you will wear and what you bring.
 * On a phone they are one floating bar within thumb reach. From tablet width
 * up they join the title in one bar at the top: this draws its surface and
 * its left end, and each page's `TitleBar` lies over its right end. There is
 * no side menu; the trip's name opens everything else.
 */
export function TripNav({
  tripName,
  ...menu
}: MenuProps & { tripName: string }) {
  const { spaceKey, tripId } = menu;
  const pathname = usePathname();
  const at = (href: string) => pathname === href;
  const within = (href: string) => at(href) || pathname.startsWith(`${href}/`);
  // The whole trip as a path belongs to Trip, and one day of it to Plan.
  const board = `${routes.trip(spaceKey, tripId)}/board`;

  const areas: Area[] = [
    {
      href: routes.overview(spaceKey, tripId),
      label: "Trip",
      icon: House,
      color: "area-trip",
      current: at(routes.overview(spaceKey, tripId)) || at(board),
    },
    {
      href: routes.trip(spaceKey, tripId),
      label: "Plan",
      icon: CalendarDays,
      color: "area-plan",
      // The calendar is another view of the plan.
      current:
        at(routes.trip(spaceKey, tripId)) ||
        within(routes.schedule(spaceKey, tripId)) ||
        pathname.startsWith(`${board}/`),
    },
    {
      href: routes.outfits(spaceKey, tripId),
      label: "Outfits",
      icon: AREA_ICONS.outfits,
      color: "area-outfits",
      current: within(routes.outfits(spaceKey, tripId)),
    },
    {
      href: routes.packing(spaceKey, tripId),
      label: "Packing",
      icon: AREA_ICONS.packing,
      color: "area-packing",
      current: within(routes.packing(spaceKey, tripId)),
    },
  ];

  return (
    <>
      <nav
        aria-label="Trip areas"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:hidden"
      >
        <ul
          data-tour="nav-areas"
          className="glass pointer-events-auto mx-auto flex max-w-md rounded-[1.375rem] p-1"
        >
          {areas.map(({ href, label, icon: Icon, color, current }) => (
            <li key={href} className="min-w-0 flex-1">
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "area-link min-h-12.5 flex-col justify-center gap-0.5 rounded-[1.0625rem] text-xs leading-4",
                  color,
                )}
              >
                <Icon className="size-5" aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="glass fixed inset-x-3 top-[calc(0.75rem+var(--safe-top))] z-20 hidden h-15 items-center gap-2 rounded-[1.375rem] pl-2 md:flex lg:gap-4">
        <TripMenu tripName={tripName} {...menu} />
        <nav aria-label="Trip areas">
          <ul data-tour="nav-areas" className="flex gap-0.5">
            {areas.map(({ href, label, icon: Icon, color, current }) => (
              <li key={href}>
                <Link
                  href={href}
                  title={label}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "area-link h-11 gap-1.5 rounded-[0.875rem] px-2 text-sm min-[820px]:px-2.5 lg:px-3.5",
                    color,
                  )}
                >
                  <Icon className="size-4.5" aria-hidden />
                  {/* A page about one day needs the room for its days. Pages
                      you came from stay in the document, hidden, and must not
                      count. */}
                  <span className="group-has-[[data-days]:not([style*=none]_*)]/trip:max-xl:sr-only">
                    {label}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </>
  );
}
