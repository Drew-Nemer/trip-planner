import { CircleHelp, Plus } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import { RememberSpace } from "@/components/resume-link";
import { copyLabel } from "@/features/copies/copy-name";
import { CopyTitle } from "@/features/copies/copy-title";
import { UndoDelete } from "@/features/copies/undo-delete";
import {
  Ground,
  SCENE_BUTTON,
  SceneTitle,
} from "@/features/first-look/scene-page";
import { Stander } from "@/features/first-look/stander";
import { HelpButton } from "@/features/guide/help-button";
import { ReopenApp } from "@/features/navigation/reopen-app";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import { ProfileLink } from "@/features/profile/profile-link";
import { figureOf } from "@/features/spaces/avatar";
import { getMe } from "@/features/spaces/me";
import { PLAIN_CLOTHES } from "@/features/spaces/plain-clothes";
import { getSpace, listPeople } from "@/features/spaces/queries";
import { listTripScenes } from "@/features/trips/scenes";
import { TripPictures } from "@/features/trips/trip-pictures";
import { routes } from "@/lib/routes";
import { visitorNow } from "@/lib/visitor-clock";

export const metadata: Metadata = { title: "Trips" };

export default async function SpacePage({
  params,
}: {
  params: Promise<{ spaceKey: string }>;
}) {
  const { spaceKey } = await params;
  // For one try only: too slow for the phone to wait, so that it takes its
  // copy. Only when the page is opened, not when the app reads it.
  if ((await headers()).get("accept")?.includes("text/html")) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  // A link that opens nothing says so here.
  const space = await getSpace(spaceKey);
  const [people, me, now] = await Promise.all([
    listPeople(spaceKey),
    getMe(spaceKey),
    visitorNow(),
  ]);
  const today = now?.slice(0, 10) ?? null;
  const { coming, past } = await listTripScenes(
    spaceKey,
    people,
    today ?? new Date().toISOString().slice(0, 10),
  );
  const isEmpty = coming.length + past.length === 0;
  const copy = copyLabel(space.name);

  return (
    <main className="relative flex min-h-dvh flex-1 flex-col">
      <RememberSpace spaceKey={spaceKey} name={space.name} />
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
        {copy ? (
          <CopyTitle spaceKey={spaceKey} label={copy} />
        ) : (
          <h1 className="min-w-0 flex-1 font-display text-2xl leading-7 italic">
            {/* The smallest phones have no room for both words. */}
            <span className="max-[359px]:hidden">Your trips</span>
            <span className="min-[360px]:hidden">Trips</span>
          </h1>
        )}
        <HelpButton
          aria-label="Help and how-tos"
          className="press grid size-11 shrink-0 cursor-pointer place-items-center rounded-2xl hover:bg-secondary"
        >
          <CircleHelp className="size-5" aria-hidden />
        </HelpButton>
        <ProfileLink spaceKey={spaceKey} people={people} />
        {!isEmpty && (
          <Link
            href={routes.newTrip(spaceKey)}
            aria-label="New trip"
            title="New trip"
            className="strip-tool strip-add w-11 justify-center px-0 lg:px-0"
          >
            <Plus className="size-5.5" strokeWidth={2.4} aria-hidden />
          </Link>
        )}
      </header>

      {isEmpty ? (
        <>
          <SceneryPicture
            scene="countryside"
            className="fixed inset-0 -z-1 h-lvh w-full"
          />
          <div className="flex flex-1 flex-col items-center px-6 pt-[calc(6.25rem+var(--safe-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:pt-32">
            <SceneTitle>Where to first?</SceneTitle>
            <Ground className="mt-4 w-full">
              <Stander
                looks={PLAIN_CLOTHES}
                figure={figureOf((me ?? people[0])?.avatar ?? null)}
                tall={386}
              />
            </Ground>
            <Link
              href={routes.newTrip(spaceKey)}
              className={`${SCENE_BUTTON} mt-8 max-w-sm`}
            >
              New trip
            </Link>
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
