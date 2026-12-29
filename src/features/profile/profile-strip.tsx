import { ArrowLeft, CircleHelp } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { frost } from "@/components/kit/day";
import { HelpButton } from "@/features/guide/help-button";
import { BackToTrip } from "@/features/navigation/trip-place";
import type { Trip } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const BACK =
  "press grid h-11 min-w-11 shrink-0 cursor-pointer place-items-center rounded-xl hover:bg-accent";

/**
 * The strip on top of the profile, the same shape as a trip's. The profile
 * is outside any trip, so it has a way back where a trip has its areas:
 * to the trip it was opened from, or to all of them.
 */
export function ProfileStrip({
  spaceKey,
  household,
  cameFrom,
  add,
}: {
  spaceKey: string;
  /** The household's name. */
  household: string;
  cameFrom?: Trip;
  add: ReactNode;
}) {
  const arrow = <ArrowLeft className="size-5" aria-hidden />;
  return (
    <header
      className={cn(
        frost("strip"),
        "fixed inset-x-2.5 top-[calc(0.625rem+var(--safe-top))] z-20 flex min-h-14 items-center gap-1.5 rounded-[1.25rem] py-1 pr-2 pl-1.5 md:inset-x-3 md:top-[calc(0.75rem+var(--safe-top))] md:min-h-15 md:rounded-[1.375rem] md:pr-2.5 md:pl-2",
      )}
    >
      {cameFrom ? (
        <BackToTrip
          spaceKey={spaceKey}
          trip={cameFrom}
          aria-label={`Back to ${cameFrom.name}`}
          className={BACK}
        >
          {arrow}
        </BackToTrip>
      ) : (
        <Link
          href={routes.space(spaceKey)}
          aria-label="All trips"
          className={BACK}
        >
          {arrow}
        </Link>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="font-display text-2xl leading-7">Profile</h1>
        <p className="as-typed truncate text-xs leading-4 font-medium text-muted-foreground">
          {household}
        </p>
      </div>
      <HelpButton
        aria-label="Help and how-tos"
        className="press grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-accent"
      >
        <CircleHelp className="size-5" aria-hidden />
      </HelpButton>
      {add}
    </header>
  );
}
