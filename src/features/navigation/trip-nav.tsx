"use client";

import { House, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type CSSProperties, startTransition, useOptimistic } from "react";
import { AREA_ICONS } from "@/components/icons";
import { useKeyboardUp } from "@/components/use-keyboard-up";
import { useToday } from "@/components/use-today";
import { stillToPack } from "@/features/offline/ticks";
import { useTicks } from "@/features/offline/use-ticks";
import type { Leg } from "@/features/packing/leg";
import type { Trip } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { type MenuProps, TripMenu } from "./trip-menus";
import { useKept, useTripBack, useTripHome } from "./trip-place";
import {
  isTripView,
  outfitsHref,
  packingHref,
  type TripSpan,
} from "./trip-views";
import { useSlide } from "./use-slide";

type Area = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** The deep color the highlight takes on while it rests here. */
  color: string;
  /** The same, a step lighter, for the dark glass on a phone. */
  onDark: string;
  /** How many things are left to do there, shown as a tag on its icon. */
  left?: number;
  current: boolean;
};

/**
 * The tag with how many things are left to do in an area, on its corner. The
 * area someone is in says it on its own page.
 */
function Left({ count, className }: { count?: number; className: string }) {
  if (!count) return null;
  return (
    <span
      aria-hidden
      className={cn(
        "absolute grid h-4.5 min-w-4.5 place-items-center rounded-[7px] bg-(--to-pack-tag,#c22e18) px-1 text-[11px] leading-none font-bold text-(--to-pack-ink,#fff) tabular-nums",
        className,
      )}
    >
      {count}
    </span>
  );
}

/**
 * How you move around a trip. Its three areas are what you will do, what you
 * will wear and what you bring. Each opens on the day and the person you were
 * looking at. A tap on the one you are in goes back to its beginning.
 * The highlight sets off on the tap, without waiting for the page.
 * On a phone they are three pictures with their names, in a box of dark glass
 * that floats at the bottom, so it reads as its own thing over any scenery. A
 * finger can also slide along it: the highlight goes with it, and letting go
 * opens where it is. While the phone's keyboard is up it makes room.
 * From tablet width up they join the title in one bar at the top: this draws its surface and
 * its left end, and each page's `TitleBar` lies over its right end. There is
 * no side menu; the trip's name opens everything else.
 */
export function TripNav({
  trip,
  things,
  leg,
  ...menu
}: MenuProps & {
  trip: TripSpan & Pick<Trip, "name" | "repacking_since">;
  /** Everything on the list for the way there or back, to count what's left. */
  things: Parameters<typeof stillToPack>[0];
  leg: Leg;
}) {
  const { spaceKey, tripId } = menu;
  const pathname = usePathname();
  const at = (href: string) => pathname === href;
  const within = (href: string) => at(href) || pathname.startsWith(`${href}/`);
  const home = useTripHome(spaceKey, trip);
  const back = useTripBack(spaceKey, trip);
  const kept = useKept(tripId);
  const outfits = routes.outfits(spaceKey, tripId);
  const packing = routes.packing(spaceKey, tripId);
  const here = isTripView(pathname, spaceKey, tripId);
  // Once away, what stayed at home is no longer something to do.
  const today = useToday();
  const { ticks } = useTicks(spaceKey);
  const packUntil = trip.repacking_since ? trip.end_date : trip.start_date;

  const areas: Area[] = [
    {
      href: here ? home : back,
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
      left:
        today && today <= packUntil
          ? stillToPack(things, ticks, leg).length
          : 0,
      current: within(packing),
    },
  ];

  const router = useRouter();
  // The area tapped, until its page is here or the way there has failed.
  const [on, setTapped] = useOptimistic(
    areas.findIndex(({ current }) => current),
  );
  const open = (index: number) =>
    startTransition(() => {
      setTapped(index);
      router.push(areas[index].href);
    });
  const { slide, ...finger } = useSlide(areas.length, (index) => {
    if (index !== on) open(index);
  });
  const near = slide === null ? on : Math.round(slide);
  // The highlight is drawn by the row itself, from which area it rests on.
  const bar = (shade: "color" | "onDark") => ({
    "data-on": near >= 0 ? "" : undefined,
    style: {
      "--areas": areas.length,
      ...(near >= 0 && {
        "--at": slide ?? on,
        "--area-shade": areas[near][shade],
      }),
    } as CSSProperties,
  });
  const link = (index: number) => ({
    href: areas[index].href,
    title: areas[index].label,
    "aria-current": areas[index].current ? ("page" as const) : undefined,
    "data-on": index === near ? "" : undefined,
    // Not called for a click that opens a new tab, which moves nothing.
    onNavigate: (event: { preventDefault: () => void }) => {
      event.preventDefault();
      open(index);
    },
  });

  const isTyping = useKeyboardUp();

  return (
    <>
      <nav
        aria-label="Trip areas"
        data-away={isTyping ? "" : undefined}
        className="tab-bar z-20 md:hidden"
      >
        <ul
          {...bar("onDark")}
          {...finger}
          data-sliding={slide === null ? undefined : ""}
          data-tour="nav-areas"
          className="area-bar"
        >
          {areas.map(({ label, icon: Icon, left, current }, index) => (
            <li key={label}>
              <Link {...link(index)} draggable={false} className="area-link">
                <span className="relative">
                  <Icon className="size-[21px]" strokeWidth={1.9} aria-hidden />
                  {!current && (
                    <Left
                      count={left}
                      className="-top-2 left-[calc(100%-7px)]"
                    />
                  )}
                </span>
                <span>{label}</span>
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
            {areas.map(({ label, icon: Icon, left, current }, index) => (
              <li key={label}>
                <Link
                  {...link(index)}
                  className="area-link h-11 gap-1.5 rounded-[0.875rem] px-3 text-sm lg:px-4"
                >
                  <Icon className="size-4.5" aria-hidden />
                  {/* A page about one day needs the room for its days, and on
                      a tablet the calendar needs it for its dates. Pages
                      you came from stay in the document, hidden, and must not
                      count. */}
                  <span className="group-has-[[data-corner]:not([style*='display:_none']_*)]/trip:max-[70rem]:sr-only group-has-[[data-days]:not([style*='display:_none']_*)]/trip:max-xl:sr-only">
                    {label}
                  </span>
                  {!current && (
                    <Left count={left} className="-top-1 -right-1" />
                  )}
                  {Boolean(left) && (
                    <span className="sr-only">, {left} to pack</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </>
  );
}
