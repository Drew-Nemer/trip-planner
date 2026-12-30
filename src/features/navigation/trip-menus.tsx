"use client";

import {
  Check,
  ChevronDown,
  CircleHelp,
  ClipboardCheck,
  Lightbulb,
  ListChecks,
  Map as MapIcon,
  PawPrint,
  Plus,
  Settings2,
  UserPlus,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToday } from "@/components/use-today";
import { openHelp } from "@/features/guide/help-button";
import { bringUpIdeas, IDEAS_UP } from "@/features/shelf/tray";
import { routes } from "@/lib/routes";
import { nearTrips } from "./near-trips";
import type { TripLink } from "./queries";
import { OpenTrip } from "./trip-place";
import {
  openTripChecks,
  openTripSettings,
  thingsToCheck,
} from "./trip-settings";

type Props = {
  spaceKey: string;
  tripId: string;
  trips: TripLink[];
};

/** Tall enough for a thumb, which the menu's stock rows are not. */
const ROW =
  "min-h-11 cursor-pointer gap-3 rounded-lg px-3 text-[15px] font-semibold [&_svg:not([class*=size-])]:size-5";

/** The nearest trips, with a tick on the open one. */
function NearTrips({ spaceKey, tripId, trips }: Props) {
  const today = useToday();
  // An only trip is the one whose name was just tapped.
  if (trips.length < 2) return null;
  return (
    <>
      <DropdownMenuLabel className="px-3 pt-2 pb-1 text-xs font-semibold text-muted-foreground">
        Trips
      </DropdownMenuLabel>
      {nearTrips(trips, tripId, today).map((trip) => (
        <DropdownMenuItem key={trip.id} asChild className={ROW}>
          <OpenTrip spaceKey={spaceKey} trip={trip}>
            <span className="min-w-0 flex-1 truncate">{trip.name}</span>
            {trip.id === tripId && <Check aria-label="Open now" />}
          </OpenTrip>
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
    </>
  );
}

/** What to check before the trip, and how many. Read as the menu opens. */
function ChecksRow() {
  const [things] = useState(thingsToCheck);
  if (!things) return null;
  const { count, first } = things;
  return (
    <DropdownMenuItem className={ROW} onSelect={openTripChecks}>
      <ClipboardCheck />
      <span className="min-w-0 flex-1">
        Things to check
        {first && (
          <span className="as-typed line-clamp-2 text-[13px] leading-4.5 font-medium text-muted-foreground">
            {first}
          </span>
        )}
      </span>
      {count > 0 && (
        <span className="text-muted-foreground tabular-nums">{count}</span>
      )}
    </DropdownMenuItem>
  );
}

/**
 * The ideas without a day, on every page. They lie on the day list, which is
 * a zoom away from most of them, so a saved one looked lost.
 */
function IdeasRow({
  spaceKey,
  tripId,
  ideas,
}: Pick<MenuProps, "spaceKey" | "tripId" | "ideas">) {
  const page = routes.trip(spaceKey, tripId);
  const isHere = usePathname() === page;
  if (ideas === 0) return null;
  const row = (
    <>
      <Lightbulb />
      <span className="flex-1">Ideas</span>
      <span className="text-muted-foreground tabular-nums">{ideas}</span>
    </>
  );
  return isHere ? (
    <DropdownMenuItem className={ROW} onSelect={bringUpIdeas}>
      {row}
    </DropdownMenuItem>
  ) : (
    <DropdownMenuItem asChild className={ROW}>
      <Link href={`${page}${IDEAS_UP}`}>{row}</Link>
    </DropdownMenuItem>
  );
}

export type MenuProps = Props & {
  hasPets: boolean;
  /** How many ideas wait without a day. */
  ideas: number;
};

/**
 * Everything that is not one of the areas: the rest of this trip, its
 * settings, help, and the other trips. The trip's name opens it. Dressing is
 * not in it: it is no place of its own, and opens from the figure or a look
 * wherever one is shown.
 */
function MenuRows({ hasPets, ideas, ...props }: MenuProps) {
  const { spaceKey, tripId } = props;
  return (
    <DropdownMenuContent
      align="start"
      sideOffset={10}
      className="w-68 rounded-3xl p-2"
    >
      <DropdownMenuItem asChild className={ROW}>
        <Link href={routes.todos(spaceKey, tripId)}>
          <ListChecks /> To-dos
        </Link>
      </DropdownMenuItem>
      <ChecksRow />
      <IdeasRow spaceKey={spaceKey} tripId={tripId} ideas={ideas} />
      {hasPets && (
        <DropdownMenuItem asChild className={ROW}>
          <Link href={routes.pets(spaceKey, tripId)}>
            <PawPrint /> Pets
          </Link>
        </DropdownMenuItem>
      )}
      <DropdownMenuItem asChild className={ROW}>
        <Link href={routes.coming(spaceKey, tripId)}>
          <UserPlus /> Invite someone
        </Link>
      </DropdownMenuItem>
      <DropdownMenuItem asChild className={ROW}>
        <Link href={routes.profile(spaceKey, { tripId })}>
          <Users /> Profile
        </Link>
      </DropdownMenuItem>
      <DropdownMenuItem className={ROW} onSelect={openTripSettings}>
        <Settings2 /> Trip settings
      </DropdownMenuItem>
      <DropdownMenuItem className={ROW} onSelect={openHelp}>
        <CircleHelp /> Help and how-tos
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <NearTrips {...props} />
      <DropdownMenuItem asChild className={ROW}>
        <Link href={routes.space(spaceKey)}>
          <MapIcon /> All trips
        </Link>
      </DropdownMenuItem>
      <DropdownMenuItem asChild className={ROW}>
        <Link href={routes.newTrip(spaceKey, { tripId })}>
          <Plus /> New trip
        </Link>
      </DropdownMenuItem>
    </DropdownMenuContent>
  );
}

const MENU_NAME = "More of this trip, and other trips";

/** From tablet width up: the trip's name, at the left end of the one bar. */
export function TripMenu({
  tripName,
  ...menu
}: MenuProps & { tripName: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${tripName}. ${MENU_NAME}`}
        data-tour="help"
        className="flex h-11 min-w-0 cursor-pointer items-center gap-1 rounded-[0.875rem] pr-2 pl-3 text-[15px] font-bold hover:bg-accent"
      >
        <span className="as-typed max-w-24 truncate min-[820px]:max-w-28 lg:max-w-44 xl:max-w-64 group-has-[[data-days]:not([style*='display:_none']_*)]/trip:xl:max-w-44 group-has-[[data-days=named]:not([style*='display:_none']_*)]/trip:xl:max-2xl:max-w-32">
          {tripName}
        </span>
        <ChevronDown
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      </DropdownMenuTrigger>
      <MenuRows {...menu} />
    </DropdownMenu>
  );
}

/**
 * On a phone the title of the page opens the same menu. The button lies over
 * the title and its line, so all of it can be tapped.
 */
export function TitleMenu(menu: MenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={MENU_NAME}
        data-tour="help"
        className="absolute -inset-x-1.5 -inset-y-1 cursor-pointer rounded-2xl active:bg-foreground/5 md:hidden"
      />
      <MenuRows {...menu} />
    </DropdownMenu>
  );
}
