import type { Metadata } from "next";
import { AddAnything } from "@/features/add-plan/add-anything";
import { DayKeeper } from "@/features/navigation/day-keeper";
import { TitleBar } from "@/features/navigation/title-bar";
import { Keep } from "@/features/navigation/trip-place";
import { LooksInPlace } from "@/features/outfits/carousel/looks-in-place";
import { LooksOf } from "@/features/outfits/pick-look/looks-of";
import { LookRoom } from "@/features/outfits/room/look-room";
import { PlanOverLook } from "@/features/outfits/room/plan-over-look";
import { EmptyRoom } from "@/features/outfits/room/scenery";
import { Arriving } from "@/features/outfits/wardrobe/arriving";
import { GoneLook } from "@/features/outfits/wardrobe/gone-look";
import { OpenOnWide } from "@/features/outfits/wardrobe/open-on-wide";
import {
  readWardrobe,
  type WardrobeProps,
} from "@/features/outfits/wardrobe/read";
import {
  looksInOrder,
  OthersLines,
  ShelvesBeside,
  StepInDay,
  stageHref,
  standAt,
  viewsFromStage,
  Wardrobe,
  WardrobeView,
  wardrobeTitle,
} from "@/features/outfits/wardrobe/wardrobe";
import { PlanPanels } from "@/features/plan-panel/plan-panels";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Outfits" };

type Props = {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{
    /** The look on the stage. */
    look?: string;
    /** A plan it is worn to, open over the stage. */
    plan?: string;
    who?: string;
    /** One day fills the wardrobe, or "all" of them do. */
    day?: string;
    days?: string;
    /** "carousel" shows one look at a time, in the place it is worn. */
    view?: string;
    /**
     * The day that was on screen in Trip or Packing: it opens there. The
     * carousel also takes a plan or a look, to come back to the same one.
     */
    at?: string;
  }>;
};

/**
 * Everything she wears, on one page: the shelves with a look for each part of
 * the trip, and the stage where one of them is put on her. A computer shows
 * both beside each other. A phone shows the shelves, and a look opens over
 * them. The carousel shows the same looks one by one, where they are worn.
 */
export default function OutfitsPage(props: Props) {
  return (
    <Arriving>
      <Outfits {...props} />
    </Arriving>
  );
}

async function Outfits({ params, searchParams }: Props) {
  const { spaceKey, tripId } = await params;
  const search = await searchParams;
  const wardrobe = await readWardrobe({ spaceKey, tripId }, search);
  return (
    <LooksOf {...wardrobe}>
      <Shown wardrobe={wardrobe} search={search} />
    </LooksOf>
  );
}

function Shown({
  wardrobe,
  search,
}: {
  wardrobe: WardrobeProps;
  search: Awaited<Props["searchParams"]>;
}) {
  const { spaceKey } = wardrobe;
  const tripId = wardrobe.trip.id;
  const { dressing, person, day, today } = wardrobe;
  if (dressing) {
    return (
      <>
        <LookRoom
          spaceKey={spaceKey}
          tripId={tripId}
          outfitId={dressing}
          wardrobe={<ShelvesBeside {...wardrobe} />}
          looks={looksInOrder(wardrobe)}
          views={viewsFromStage(wardrobe)}
          others={wardrobe.people.length > 1 && <OthersLines {...wardrobe} />}
          place={<StepInDay {...wardrobe} />}
        />
        {search.plan && (
          <PlanPanels spaceKey={spaceKey} tripId={tripId}>
            <PlanOverLook
              planId={search.plan}
              look={routes.outfit(spaceKey, tripId, dressing)}
            />
          </PlanPanels>
        )}
      </>
    );
  }

  if (search.view === "carousel") {
    return <LooksInPlace {...wardrobe} search={search} />;
  }

  // Opened from the menu, a wide screen goes on to the next look she wears.
  const isPlain = !search.day && !search.days && !search.look;
  const next = isPlain ? stageHref(wardrobe) : null;
  const { shelves, days } = wardrobe;
  const from =
    standAt(shelves, search.at)?.day ??
    days.find((one) => one === search.at) ??
    today;
  return (
    <>
      {search.look && <GoneLook />}
      <Keep
        tripId={tripId}
        // Only someone who was asked for: the first person is just a guess.
        who={person?.id === search.who ? search.who : null}
        days={day ?? undefined}
      />
      {!day && (
        <DayKeeper key={person?.id} tripId={tripId} day={from ?? undefined} />
      )}
      <TitleBar
        spaceKey={spaceKey}
        tripId={tripId}
        title="Outfits"
        {...wardrobeTitle(wardrobe)}
        tools={<WardrobeView {...wardrobe} at={search.at} />}
        add={
          <AddAnything page="outfits" day={day ?? undefined} who={person?.id} />
        }
      />
      {next && (
        <div className="max-[80rem]:hidden">
          <OpenOnWide href={next} />
          <EmptyRoom />
        </div>
      )}
      <div className={next ? "min-[80rem]:hidden" : undefined}>
        <Wardrobe {...wardrobe} />
      </div>
    </>
  );
}
