import { X } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { listActivities } from "@/features/itinerary/queries";
import { TitleBar } from "@/features/navigation/title-bar";
import { shownChoice, wornInEach } from "@/features/outfits/choices";
import { slotFor } from "@/features/outfits/garments";
import { OutfitWeather } from "@/features/outfits/outfit-weather";
import { getOutfitLinks } from "@/features/outfits/queries";
import { AddItem } from "@/features/outfits/room/add-item";
import { Dressing } from "@/features/outfits/room/dressing";
import { dressingFor } from "@/features/outfits/room/dressing-for";
import { DressingRoom } from "@/features/outfits/room/dressing-room";
import { inWearingOrder, wornLine } from "@/features/outfits/when";
import { listPackingItems } from "@/features/packing/queries";
import { listPeople } from "@/features/spaces/queries";
import type { Outfit } from "@/lib/database.types";
import { routes } from "@/lib/routes";

/**
 * One look on the stage: she stands on the podium in it, with the closet to
 * dress her from. It reads what it needs and brings its own strip.
 */
export async function LookRoom({
  spaceKey,
  tripId,
  outfitId,
  wardrobe,
  closeHref,
  tools,
}: {
  spaceKey: string;
  tripId: string;
  outfitId: string;
  /** All looks, to stand beside her where there is room. */
  wardrobe: ReactNode;
  /** Back to the shelves, for a screen without room for them. */
  closeHref: string;
  /** The View button. */
  tools: ReactNode;
}) {
  const [links, packingItems, people, activities] = await Promise.all([
    getOutfitLinks(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    listPeople(spaceKey),
    listActivities(spaceKey, tripId),
  ]);
  const outfit = links.outfits.find((candidate) => candidate.id === outfitId);
  if (!outfit) notFound();

  const wearer = people.find((person) => person.id === outfit.person_id);
  const dressing = dressingFor({
    spaceKey,
    outfit,
    links,
    packingItems,
    people,
  });
  // The weather is about what she would go out in: the choice that counts.
  const goesOut = wornInEach(dressing.look)[shownChoice(outfit) - 1];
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
      {...dressing}
    >
      <DressingRoom
        name={outfit.name}
        wardrobe={wardrobe}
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
                  packingItems
                    .filter((item) => goesOut.includes(item.id))
                    .map(slotFor),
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
              <>
                {tools}
                <Link
                  href={closeHref}
                  replace
                  aria-label="Close, back to all looks"
                  className="strip-tool order-last min-[80rem]:hidden"
                >
                  <X className="size-5" aria-hidden />
                </Link>
              </>
            }
            add={<AddItem />}
          />
        </div>
      </DressingRoom>
    </Dressing>
  );
}
