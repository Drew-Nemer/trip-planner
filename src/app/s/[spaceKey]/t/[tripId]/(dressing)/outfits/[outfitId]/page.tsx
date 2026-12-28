import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { listActivities } from "@/features/itinerary/queries";
import { TitleBar } from "@/features/navigation/title-bar";
import {
  addPieces,
  setPieceWorn,
  setStyling,
  swapPieces,
} from "@/features/outfits/actions";
import { slotFor } from "@/features/outfits/garments";
import { setPieceLook } from "@/features/outfits/look-actions";
import { OutfitWeather } from "@/features/outfits/outfit-weather";
import { getOutfitLinks } from "@/features/outfits/queries";
import { AddItem } from "@/features/outfits/room/add-item";
import { Dressing } from "@/features/outfits/room/dressing";
import { DressingRoom } from "@/features/outfits/room/dressing-room";
import { RoomMenu } from "@/features/outfits/room/room-menu";
import { inWearingOrder, wornLine } from "@/features/outfits/when";
import { setPackedMany } from "@/features/packing/actions";
import { listPackingItems } from "@/features/packing/queries";
import { setAvatar } from "@/features/spaces/actions";
import { figureOf } from "@/features/spaces/avatar";
import { FigurePicker } from "@/features/spaces/figure-picker";
import { listPeople } from "@/features/spaces/queries";
import type { Outfit } from "@/lib/database.types";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Dress an outfit" };

export default async function OutfitPage({
  params,
}: {
  params: Promise<{ spaceKey: string; tripId: string; outfitId: string }>;
}) {
  const { spaceKey, tripId, outfitId } = await params;
  const [links, packingItems, people, activities] = await Promise.all([
    getOutfitLinks(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    listPeople(spaceKey),
    listActivities(spaceKey, tripId),
  ]);
  const outfit = links.outfits.find((candidate) => candidate.id === outfitId);
  if (!outfit) notFound();

  const wearer = people.find((person) => person.id === outfit.person_id);
  // An outfit for nobody in particular can draw on everything.
  const closet = packingItems.filter(
    (item) =>
      !wearer || item.person_id === wearer.id || item.person_id === null,
  );
  const worn = links.items
    .filter((link) => link.outfit_id === outfit.id)
    .map((link) => link.packing_item_id);
  const planIds = new Set(
    links.activities
      .filter((link) => link.outfit_id === outfit.id)
      .map((link) => link.activity_id),
  );

  // The looks of the same person, in the order they are worn.
  const looks = inWearingOrder(
    links.outfits.filter(({ person_id }) => person_id === outfit.person_id),
  );
  const at = looks.findIndex(({ id }) => id === outfit.id);
  const beside = (look: Outfit | undefined, which: string) =>
    look && {
      name: look.name,
      label: `The look ${which}, ${look.name}`,
      href: routes.outfit(spaceKey, tripId, look.id),
    };
  const wornFor = activities.filter((activity) => planIds.has(activity.id));

  return (
    <Dressing
      // A look next door is another room, not this one with new clothes.
      key={outfit.id}
      closet={closet}
      worn={worn}
      styling={outfit.styling}
      figure={wearer && figureOf(wearer.avatar)}
      onWear={setPieceWorn.bind(null, spaceKey, outfit.id)}
      onSwap={swapPieces.bind(null, spaceKey, outfit.id)}
      onAdd={addPieces.bind(null, spaceKey, outfit.id)}
      onPack={setPackedMany.bind(null, spaceKey)}
      onStyling={setStyling.bind(null, spaceKey, outfit.id)}
      onLook={setPieceLook.bind(null, spaceKey)}
    >
      <DressingRoom
        name={outfit.name}
        weather={
          <Suspense>
            <OutfitWeather
              spaceKey={spaceKey}
              tripId={tripId}
              outfit={outfit}
              wornFor={wornFor}
              activities={activities}
              slots={
                new Set(
                  closet.filter((item) => worn.includes(item.id)).map(slotFor),
                )
              }
            />
          </Suspense>
        }
      >
        <div className="relative z-20 px-5 pt-[calc(0.625rem+var(--safe-top))]">
          <TitleBar
            spaceKey={spaceKey}
            tripId={tripId}
            title={outfit.name}
            line={wornLine(outfit, wornFor) ?? wearer?.name ?? "For anyone"}
            one={{
              name: outfit.name,
              before: beside(looks[at - 1], "before"),
              after: beside(looks[at + 1], "after"),
            }}
            tools={
              <RoomMenu
                allHref={`${routes.outfits(spaceKey, tripId)}#outfit-${outfit.id}`}
                person={wearer?.name}
              >
                {wearer && (
                  <FigurePicker
                    name={wearer.name}
                    avatar={wearer.avatar}
                    onChange={setAvatar.bind(null, spaceKey, wearer.id)}
                  />
                )}
              </RoomMenu>
            }
            add={<AddItem />}
          />
        </div>
      </DressingRoom>
    </Dressing>
  );
}
