"use client";

import { House, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties } from "react";
import { AREA_ICONS } from "@/components/icons";
import { useToday } from "@/components/use-today";
import type { Trip } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { type MenuProps, TripMenu } from "./trip-menus";
import { useKept, useTripHome, useTripPlace } from "./trip-place";
import {
  isTripView,
  outfitsHref,
  packingHref,
  type TripSpan,
  tripHref,
} from "./trip-views";

type Area = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** The deep color the highlight takes on while it rests here. */
  color: string;
  /** The same, a step lighter, for the dark bar on a phone. */
  onDark: string;
  /** How many things are left to do there, shown as a tag on its icon. */
  left?: number;
  current: boolean;
};

/**
 * How you move around a trip. Its three areas are what you will do, what you
 * will wear and what you bring. Each opens on the day and the person you were
 * looking at. A tap on the one you are in goes back to its beginning.
 * On a phone they are a bar of dark glass along the bottom edge, so it reads
 * as its own thing over any scenery. From tablet width
 * up they join the title in one bar at the top: this draws its surface and
 * its left end, and each page's `TitleBar` lies over its right end. There is
 * no side menu; the trip's name opens everything else.
 */
export function TripNav({
  trip,
  toPack,
  ...menu
}: MenuProps & {
  trip: TripSpan & Pick<Trip, "name" | "repacking_since">;
  /** How many things are not in a bag yet, for the way there or back. */
  toPack: number;
}) {
  const { spaceKey, tripId } = menu;
  const pathname = usePathname();
  const at = (href: string) => pathname === href;
  const within = (href: string) => at(href) || pathname.startsWith(`${href}/`);
  const home = useTripHome(spaceKey, trip);
  const place = useTripPlace(tripId);
  const kept = useKept(tripId);
  const outfits = routes.outfits(spaceKey, tripId);
  const packing = routes.packing(spaceKey, tripId);
  const here = isTripView(pathname, spaceKey, tripId);
  // Once away, what stayed at home is no longer something to do.
  const today = useToday();
  const packUntil = trip.repacking_since ? trip.end_date : trip.start_date;

  const areas: Area[] = [
    {
      href: here || !place ? home : tripHref(spaceKey, tripId, place),
      label: "Trip",
      icon: House,
      color: "var(--color-indigo-600)",
      onDark: "#5a54d0",
      // To-dos and pets open from the trip's own menu.
      current:
        here ||
        within(routes.todos(spaceKey, tripId)) ||
        within(routes.pets(spaceKey, tripId)),
    },
    {
      href: outfitsHref(spaceKey, tripId, {
        who: kept.who,
        day: at(outfits) ? undefined : kept.day,
      }),
      label: "Outfits",
      icon: AREA_ICONS.outfits,
      color: "var(--color-pink-600)",
      onDark: "#b8326f",
      current: within(outfits),
    },
    {
      href: at(packing) ? packing : packingHref(spaceKey, tripId, kept),
      label: "Packing",
      icon: AREA_ICONS.packing,
      color: "var(--color-amber-600)",
      onDark: "#a8651a",
      left: today && today <= packUntil ? toPack : 0,
      current: within(packing),
    },
  ];

  const on = areas.findIndex(({ current }) => current);
  // The highlight is drawn by the row itself, from which area it rests on.
  const bar = (shade: "color" | "onDark") => ({
    "data-on": on >= 0 ? "" : undefined,
    style: {
      "--areas": areas.length,
      ...(on >= 0 && { "--at": on, "--area-shade": areas[on][shade] }),
    } as CSSProperties,
  });

  return (
    <>
      <nav
        aria-label="Trip areas"
        className="tab-bar fixed inset-x-0 bottom-0 z-20 md:hidden"
      >
        <ul
          {...bar("onDark")}
          data-tour="nav-areas"
          className="area-bar mx-auto max-w-md"
        >
          {areas.map(({ href, label, icon: Icon, onDark, left, current }) => (
            <li key={label}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                style={{ "--area-shade": onDark } as CSSProperties}
                className="area-link h-11 flex-col text-xs leading-4"
              >
                <span className="relative grid h-7 place-items-center">
                  <Icon className="size-5.5" aria-hidden />
                  {Boolean(left) && (
                    <span
                      aria-hidden
                      className="absolute -top-1 left-[calc(100%-0.5rem)] grid h-4.5 min-w-4.5 place-items-center rounded-full bg-[#c22e18] px-1 text-[11px] leading-none font-bold text-white tabular-nums"
                    >
                      {left}
                    </span>
                  )}
                </span>
                <span className="relative">{label}</span>
                {Boolean(left) && (
                  <span className="sr-only">, {left} to pack</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="glass fixed inset-x-3 top-[calc(0.75rem+var(--safe-top))] z-20 hidden h-15 items-center gap-2 rounded-[1.375rem] pl-2 md:flex lg:gap-4">
        <TripMenu tripName={trip.name} {...menu} />
        <nav aria-label="Trip areas">
          <ul
            {...bar("color")}
            data-tour="nav-areas"
            className="area-bar rounded-[0.875rem]"
          >
            {areas.map(({ href, label, icon: Icon, current }) => (
              <li key={label}>
                <Link
                  href={href}
                  title={label}
                  aria-current={current ? "page" : undefined}
                  className="area-link h-11 gap-1.5 rounded-[0.875rem] px-3 text-sm lg:px-4"
                >
                  <Icon className="size-4.5" aria-hidden />
                  {/* A page about one day needs the room for its days. Pages
                      you came from stay in the document, hidden, and must not
                      count. */}
                  <span className="group-has-[[data-days]:not([style*=none]_*)]/trip:max-[87.5rem]:sr-only">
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
