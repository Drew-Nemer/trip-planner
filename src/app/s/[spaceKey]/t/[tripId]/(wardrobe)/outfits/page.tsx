import type { Metadata } from "next";
import { DayKeeper } from "@/features/navigation/day-keeper";
import { TitleBar } from "@/features/navigation/title-bar";
import { Keep } from "@/features/navigation/trip-place";
import {
  readWardrobe,
  type WardrobeProps,
} from "@/features/outfits/wardrobe/read";
import {
  AddLook,
  Wardrobe,
  WardrobeView,
  wardrobeTitle,
} from "@/features/outfits/wardrobe/wardrobe";

export const metadata: Metadata = { title: "Outfits" };

type Props = {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{ who?: string; day?: string }>;
};

export default async function OutfitsPage({ params, searchParams }: Props) {
  const search = await searchParams;
  const wardrobe: WardrobeProps = await readWardrobe(await params, search);
  const { person, day } = wardrobe;
  return (
    <>
      <Keep
        tripId={wardrobe.trip.id}
        // Only someone who was asked for: the first person is just a guess.
        who={person?.id === search.who ? search.who : null}
        days={day ?? undefined}
      />
      {!day && <DayKeeper key={person?.id} tripId={wardrobe.trip.id} />}
      <TitleBar
        spaceKey={wardrobe.spaceKey}
        tripId={wardrobe.trip.id}
        title="Outfits"
        {...wardrobeTitle(wardrobe)}
        tools={<WardrobeView {...wardrobe} />}
        add={<AddLook {...wardrobe} />}
      />
      <Wardrobe {...wardrobe} />
    </>
  );
}
