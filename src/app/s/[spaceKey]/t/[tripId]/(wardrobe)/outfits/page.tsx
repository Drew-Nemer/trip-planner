import type { Metadata } from "next";
import { DayKeeper } from "@/features/navigation/day-keeper";
import { TitleBar } from "@/features/navigation/title-bar";
import { Keep } from "@/features/navigation/trip-place";
import { LookRoom } from "@/features/outfits/room/look-room";
import { EmptyRoom } from "@/features/outfits/room/scenery";
import { Arriving } from "@/features/outfits/wardrobe/arriving";
import { OpenOnWide } from "@/features/outfits/wardrobe/open-on-wide";
import { readWardrobe } from "@/features/outfits/wardrobe/read";
import {
  AddLook,
  closeHref,
  looksInOrder,
  OneDayLine,
  OthersLines,
  ShelvesBeside,
  StepInDay,
  stageHref,
  Wardrobe,
  WardrobeView,
  wardrobeTitle,
} from "@/features/outfits/wardrobe/wardrobe";

export const metadata: Metadata = { title: "Outfits" };

type Props = {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{
    /** The look on the stage. */
    look?: string;
    who?: string;
    /** One day fills the wardrobe, or "all" of them do. */
    day?: string;
    days?: string;
    /** The day that was on screen in Trip or Packing: it opens there. */
    at?: string;
  }>;
};

/**
 * Everything she wears, on one page: the shelves with a look for each part of
 * the trip, and the stage where one of them is put on her. A computer shows
 * both beside each other. A phone shows the shelves, and a look opens over
 * them.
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
  const { dressing, person, day } = wardrobe;
  if (dressing) {
    return (
      <LookRoom
        spaceKey={spaceKey}
        tripId={tripId}
        outfitId={dressing}
        wardrobe={<ShelvesBeside {...wardrobe} />}
        closeHref={closeHref(wardrobe)}
        looks={looksInOrder(wardrobe)}
        views={<OneDayLine {...wardrobe} />}
        others={<OthersLines {...wardrobe} />}
        place={<StepInDay {...wardrobe} />}
      />
    );
  }

  // Opened from the menu, a wide screen goes on to the next look she wears.
  const isPlain = !search.day && !search.days;
  const next = isPlain ? stageHref(wardrobe) : null;
  return (
    <>
      <Keep
        tripId={tripId}
        // Only someone who was asked for: the first person is just a guess.
        who={person?.id === search.who ? search.who : null}
        days={day ?? undefined}
      />
      {!day && <DayKeeper key={person?.id} tripId={tripId} day={search.at} />}
      <TitleBar
        spaceKey={spaceKey}
        tripId={tripId}
        title="Outfits"
        {...wardrobeTitle(wardrobe)}
        tools={<WardrobeView {...wardrobe} />}
        add={<AddLook {...wardrobe} />}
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
