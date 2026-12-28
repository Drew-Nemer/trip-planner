"use client";

import {
  Check,
  ChevronsUpDown,
  CircleHelp,
  Ellipsis,
  ListChecks,
  PawPrint,
  Settings2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { DressForm } from "@/components/icons";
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
import { APP_NAME } from "@/lib/app";
import { routes } from "@/lib/routes";
import { nearTrips } from "./near-trips";
import type { TripLink } from "./queries";
import { openTripSettings } from "./trip-settings";

type Props = {
  spaceKey: string;
  tripId: string;
  trips: TripLink[];
};

/** Tall enough for a thumb, which the menu's stock rows are not. */
const ROW = "min-h-11 cursor-pointer px-3 text-[15px]";

/** The nearest trips, with a tick on the open one, and the way to them all. */
function TripRows({ spaceKey, tripId, trips }: Props) {
  const today = useToday();
  return (
    <>
      <DropdownMenuLabel className="eyebrow px-3 pt-2">Trips</DropdownMenuLabel>
      {nearTrips(trips, tripId, today).map((trip) => (
        <DropdownMenuItem key={trip.id} asChild className={ROW}>
          <Link href={routes.overview(spaceKey, trip.id)}>
            <span className="min-w-0 flex-1 truncate">{trip.name}</span>
            {trip.id === tripId && <Check aria-label="Open now" />}
          </Link>
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
      <DropdownMenuItem asChild className={ROW}>
        <Link href={routes.space(spaceKey)}>All trips and new trip</Link>
      </DropdownMenuItem>
    </>
  );
}

/** The top of the side menu on a computer: which trip this is, and the others. */
export function TripSwitcher({
  tripName,
  ...props
}: Props & { tripName: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="hidden min-h-14 w-full cursor-pointer items-center gap-3 rounded-2xl px-3 text-left hover:bg-accent lg:flex">
        <span className="min-w-0 flex-1">
          <span className="eyebrow block">{APP_NAME}</span>
          <span className="block truncate font-semibold">{tripName}</span>
        </span>
        <ChevronsUpDown
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
        <span className="sr-only">Switch trip</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60 rounded-2xl p-1.5">
        <TripRows {...props} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** On a phone, everything that is not one of the four areas. */
export function MoreMenu({
  hasPets,
  dressHref,
  ...props
}: Props & {
  hasPets: boolean;
  /** Straight to the figure: the first outfit, or where one is named. */
  dressHref: string;
}) {
  const { spaceKey, tripId } = props;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="More"
        data-tour="help"
        className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-accent sm:hidden"
      >
        <Ellipsis className="size-5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 rounded-2xl p-1.5">
        <DropdownMenuItem asChild className={ROW}>
          <Link href={dressHref}>
            <DressForm /> Dress the figure
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={ROW}>
          <Link href={routes.todos(spaceKey, tripId)}>
            <ListChecks /> To-dos
          </Link>
        </DropdownMenuItem>
        {hasPets && (
          <DropdownMenuItem asChild className={ROW}>
            <Link href={routes.pets(spaceKey, tripId)}>
              <PawPrint /> Pets
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild className={ROW}>
          <Link href={`${routes.space(spaceKey)}#people`}>
            <Users /> People and invite
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem className={ROW} onSelect={openTripSettings}>
          <Settings2 /> Trip settings
        </DropdownMenuItem>
        <DropdownMenuItem className={ROW} onSelect={openHelp}>
          <CircleHelp /> Help and how-tos
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <TripRows {...props} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
