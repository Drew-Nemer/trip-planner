import { CircleHelp } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { RememberSpace } from "@/components/resume-link";
import { UndoDelete } from "@/features/copies/undo-delete";
import { HelpButton } from "@/features/guide/help-button";
import { AddButton } from "@/features/navigation/add-button";
import { ReopenApp } from "@/features/navigation/reopen-app";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import { ProfileLink } from "@/features/profile/profile-link";
import { getSpace, listPeople } from "@/features/spaces/queries";
import { createTrip } from "@/features/trips/actions";
import { listTripScenes } from "@/features/trips/scenes";
import { TripForm } from "@/features/trips/trip-form";
import { TripPictures } from "@/features/trips/trip-pictures";
import { visitorNow } from "@/lib/visitor-clock";

export const metadata: Metadata = { title: "Trips" };

export default async function SpacePage({
  params,
}: {
  params: Promise<{ spaceKey: string }>;
}) {
  const { spaceKey } = await params;
  // A link that opens nothing says so here.
  await getSpace(spaceKey);
  const [people, now] = await Promise.all([listPeople(spaceKey), visitorNow()]);
  const today = now?.slice(0, 10) ?? null;
  const { coming, past } = await listTripScenes(
    spaceKey,
    people,
    today ?? new Date().toISOString().slice(0, 10),
  );

  return (
    <main className="relative flex min-h-dvh flex-1 flex-col">
      <RememberSpace spaceKey={spaceKey} />
      <Suspense fallback={null}>
        <UndoDelete spaceKey={spaceKey} />
      </Suspense>
      <ReopenApp
        spaceKey={spaceKey}
        trips={[...coming, ...past].map(({ id, start_date, end_date }) => ({
          id,
          start_date,
          end_date,
        }))}
      />
      <header className="glass fixed inset-x-2.5 top-[calc(0.625rem+var(--safe-top))] z-20 flex min-h-14 items-center gap-1.5 rounded-[1.25rem] py-1 pr-2 pl-5 lg:inset-x-3 lg:top-[calc(0.75rem+var(--safe-top))] lg:min-h-15 lg:pl-7">
        <h1 className="min-w-0 flex-1 font-display text-2xl leading-7 italic">
          {/* The smallest phones have no room for both words. */}
          <span className="max-[359px]:hidden">Your trips</span>
          <span className="min-[360px]:hidden">Trips</span>
        </h1>
        <HelpButton
          aria-label="Help and how-tos"
          className="press grid size-11 shrink-0 cursor-pointer place-items-center rounded-2xl hover:bg-secondary"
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

      {coming.length + past.length === 0 ? (
        <>
          <SceneryPicture
            scene="countryside"
            className="fixed inset-0 -z-1 h-lvh w-full"
          />
          <div className="px-6 pt-[calc(6.25rem+var(--safe-top))] lg:px-10 lg:pt-32">
            <h2 className="font-display text-4xl leading-tight italic lg:text-6xl">
              Where to first?
            </h2>
            <p className="mt-2 max-w-xs font-semibold">
              Tap + Trip. A name and rough dates are enough to start.
            </p>
          </div>
        </>
      ) : (
        <TripPictures
          spaceKey={spaceKey}
          coming={coming}
          past={past}
          today={today}
        />
      )}
    </main>
  );
}
