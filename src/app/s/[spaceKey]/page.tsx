import { CircleHelp, Mountain } from "lucide-react";
import type { Metadata } from "next";
import { Empty } from "@/components/empty";
import { RememberSpace } from "@/components/resume-link";
import { HelpButton } from "@/features/guide/help-button";
import { AddButton } from "@/features/navigation/add-button";
import { ReopenApp } from "@/features/navigation/reopen-app";
import { ProfileLink } from "@/features/profile/profile-link";
import { getSpace, listPeople } from "@/features/spaces/queries";
import { createTrip } from "@/features/trips/actions";
import { listTrips } from "@/features/trips/queries";
import { TripForm } from "@/features/trips/trip-form";
import { TripList } from "@/features/trips/trip-list";
import { visitorNow } from "@/lib/visitor-clock";

export const metadata: Metadata = { title: "Trips" };

export default async function SpacePage({
  params,
}: {
  params: Promise<{ spaceKey: string }>;
}) {
  const { spaceKey } = await params;
  const space = await getSpace(spaceKey);
  const [trips, people, now] = await Promise.all([
    listTrips(spaceKey),
    listPeople(spaceKey),
    visitorNow(),
  ]);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-[calc(0.625rem+var(--safe-top))] pb-10">
      <RememberSpace spaceKey={spaceKey} />
      <ReopenApp
        spaceKey={spaceKey}
        trips={trips.map(({ id, start_date, end_date }) => ({
          id,
          start_date,
          end_date,
        }))}
      />
      <header className="glass sticky top-[calc(0.625rem+var(--safe-top))] z-20 -mx-2.5 mb-5 flex min-h-14 items-center gap-1.5 rounded-[1.25rem] py-1 pr-2 pl-4">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl leading-7">
            {/* The smallest phones have no room for both words. */}
            <span className="max-[359px]:hidden">Your trips</span>
            <span className="min-[360px]:hidden">Trips</span>
          </h1>
          <p className="as-typed truncate text-xs leading-4 font-medium text-muted-foreground">
            {space.name}
          </p>
        </div>
        <HelpButton
          aria-label="Help and how-tos"
          className="press grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-secondary"
        >
          <CircleHelp className="size-5" aria-hidden />
        </HelpButton>
        <ProfileLink spaceKey={spaceKey} people={people} />
        <AddButton adds="Trip" title="New trip">
          <TripForm
            action={createTrip.bind(null, spaceKey)}
            submitLabel="Create trip"
          />
        </AddButton>
      </header>

      {trips.length === 0 ? (
        <Empty icon={Mountain} title="No trips yet">
          Tap + Trip. A name and rough dates are enough to start.
        </Empty>
      ) : (
        <TripList
          spaceKey={spaceKey}
          trips={trips}
          today={now?.slice(0, 10) ?? null}
        />
      )}
    </main>
  );
}
