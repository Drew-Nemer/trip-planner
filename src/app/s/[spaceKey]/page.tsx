import { CircleHelp, Mountain, Plus } from "lucide-react";
import type { Metadata } from "next";
import { Empty } from "@/components/empty";
import { RememberSpace } from "@/components/resume-link";
import { Sheet } from "@/components/sheet";
import { HelpButton } from "@/features/guide/help-button";
import { ProfileLink } from "@/features/profile/profile-link";
import { getSpace, listPeople } from "@/features/spaces/queries";
import { createTrip } from "@/features/trips/actions";
import { listTrips } from "@/features/trips/queries";
import { TripForm } from "@/features/trips/trip-form";
import { TripList } from "@/features/trips/trip-list";
import { APP_NAME } from "@/lib/app";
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
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <RememberSpace spaceKey={spaceKey} />
      <div className="flex min-h-11 items-center gap-1">
        <p className="eyebrow flex-1">{APP_NAME}</p>
        <HelpButton
          aria-label="Help and how-tos"
          className="press grid size-11 cursor-pointer place-items-center rounded-full hover:bg-secondary"
        >
          <CircleHelp className="size-5" aria-hidden />
        </HelpButton>
        <ProfileLink spaceKey={spaceKey} people={people} />
      </div>

      <div className="mt-1 mb-5 flex items-center justify-between gap-3">
        <h1 className="min-w-0 font-display text-2xl leading-tight text-balance wrap-anywhere min-[360px]:text-3xl sm:text-4xl">
          {space.name}
        </h1>
        <Sheet
          title="New trip"
          triggerClassName="btn btn-primary shrink-0"
          trigger={
            <>
              <Plus className="size-4" /> New trip
            </>
          }
        >
          <TripForm
            action={createTrip.bind(null, spaceKey)}
            submitLabel="Create trip"
          />
        </Sheet>
      </div>

      {trips.length === 0 ? (
        <Empty icon={Mountain} title="No trips yet">
          Tap New trip. A name and rough dates are enough to start.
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
