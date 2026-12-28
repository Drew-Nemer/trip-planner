import type { Metadata } from "next";
import { LookRoom } from "@/features/outfits/room/look-room";
import { WardrobeBeside } from "@/features/outfits/wardrobe/beside";

export const metadata: Metadata = { title: "Outfits" };

export default async function OutfitPage({
  params,
}: {
  params: Promise<{ spaceKey: string; tripId: string; outfitId: string }>;
}) {
  const look = await params;
  return <LookRoom {...look} wardrobe={<WardrobeBeside {...look} />} />;
}
