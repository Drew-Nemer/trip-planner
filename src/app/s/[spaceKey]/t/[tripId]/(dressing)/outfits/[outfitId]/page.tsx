import { ChevronLeft, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Sheet } from "@/components/sheet";
import { listActivities } from "@/features/itinerary/queries";
import {
  addPieces,
  setPieceWorn,
  setStyling,
  swapPieces,
} from "@/features/outfits/actions";
import { isWornIn, shownChoice } from "@/features/outfits/choices";
import { Dresser } from "@/features/outfits/dresser";
import { slotFor } from "@/features/outfits/garments";
import { setPieceLook } from "@/features/outfits/look-actions";
import { OutfitWeather } from "@/features/outfits/outfit-weather";
import { getOutfitLinks } from "@/features/outfits/queries";
import { whenLabel } from "@/features/outfits/when";
import { setPackedMany } from "@/features/packing/actions";
import { listPackingItems } from "@/features/packing/queries";
import { setAvatar } from "@/features/spaces/actions";
import { figureOf } from "@/features/spaces/avatar";
import { FigurePicker } from "@/features/spaces/figure-picker";
import { listPeople } from "@/features/spaces/queries";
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
    .filter(
      (link) =>
        link.outfit_id === outfit.id &&
        isWornIn(link.choices, shownChoice(outfit)),
    )
    .map((link) => link.packing_item_id);
  const planIds = new Set(
    links.activities
      .filter((link) => link.outfit_id === outfit.id)
      .map((link) => link.activity_id),
  );

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-1 pb-10 lg:max-w-5xl">
      <div className="flex items-center justify-between gap-3">
        <Link
          href={`${routes.outfits(spaceKey, tripId)}#outfit-${outfit.id}`}
          className="-ml-1.5 inline-flex min-h-11 items-center gap-0.5 text-sm font-medium text-muted-foreground hover:text-ink"
        >
          <ChevronLeft className="size-4" /> All outfits
        </Link>
        {wearer && (
          <Sheet
            title={`${wearer.name}’s figure`}
            triggerClassName="plan-link cursor-pointer"
            trigger={
              <>
                <UserRound className="size-4" /> Figure
              </>
            }
          >
            <FigurePicker
              name={wearer.name}
              avatar={wearer.avatar}
              onChange={setAvatar.bind(null, spaceKey, wearer.id)}
            />
          </Sheet>
        )}
      </div>
      <Suspense>
        <OutfitWeather
          spaceKey={spaceKey}
          tripId={tripId}
          outfit={outfit}
          wornFor={activities.filter((activity) => planIds.has(activity.id))}
          activities={activities}
          slots={
            new Set(
              closet.filter((item) => worn.includes(item.id)).map(slotFor),
            )
          }
        />
      </Suspense>
      <Dresser
        closet={closet}
        worn={worn}
        name={outfit.name}
        subtitle={
          [wearer?.name, whenLabel(outfit)].filter(Boolean).join(" · ") ||
          "For anyone"
        }
        styling={outfit.styling}
        packingHref={`${routes.packing(spaceKey, tripId)}${wearer ? `?who=${wearer.id}` : ""}`}
        figure={wearer && figureOf(wearer.avatar)}
        onWear={setPieceWorn.bind(null, spaceKey, outfit.id)}
        onSwap={swapPieces.bind(null, spaceKey, outfit.id)}
        onAdd={addPieces.bind(null, spaceKey, outfit.id)}
        onPack={setPackedMany.bind(null, spaceKey)}
        onStyling={setStyling.bind(null, spaceKey, outfit.id)}
        onLook={setPieceLook.bind(null, spaceKey)}
      />
    </main>
  );
}
