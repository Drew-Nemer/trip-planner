import type { Metadata } from "next";
import { TitleBar } from "@/features/navigation/title-bar";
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
  const wardrobe: WardrobeProps = await readWardrobe(
    await params,
    await searchParams,
  );
  return (
    <>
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
