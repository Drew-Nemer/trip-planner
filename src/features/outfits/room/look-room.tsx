import { X } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { listActivities } from "@/features/itinerary/queries";
import { TitleBar } from "@/features/navigation/title-bar";
import { Keep } from "@/features/navigation/trip-place";
import { listPackingItems } from "@/features/packing/queries";
import { setAvatar } from "@/features/spaces/actions";
import { FigurePicker } from "@/features/spaces/figure-picker";
import { listPeople } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import { eachDay } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { shownChoice, wornInEach } from "../choices";
import { slotFor } from "../garments";
import { OutfitWeather } from "../outfit-weather";
import { buildOutfitViews, getOutfitLinks } from "../queries";
import { wornLine } from "../when";
import { AboutLook } from "./about-look";
import { AddItem } from "./add-item";
import { Dressing } from "./dressing";
import { dressingFor } from "./dressing-for";
import { DressingRoom } from "./dressing-room";
import { LookMenu } from "./look-menu";

/**
 * One look, worn and ready to be changed: the strip on top, her on the
 * podium, what she has on, her closet, the choices and the lock. It fills the
 * page it is placed on and reads what it needs, so there is no other screen
 * to see a look on her or to change it.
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
  /** The trip's looks, beside her where there is room. */
  wardrobe?: ReactNode;
  /**
   * Back to every look, where the wardrobe does not fit beside her. Left out,
   * it is this look's place in its wearer's wardrobe.
   */
  closeHref?: string;
  /** How to look at the wardrobe, where it stands beside her. */
  tools?: ReactNode;
}) {
  const [trip, links, packingItems, people, activities] = await Promise.all([
    getTrip(spaceKey, tripId),
    getOutfitLinks(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    listPeople(spaceKey),
    listActivities(spaceKey, tripId),
  ]);
  const outfit = buildOutfitViews(links, packingItems, activities).find(
    (candidate) => candidate.id === outfitId,
  );
  if (!outfit) notFound();

  const wearer = people.find((person) => person.id === outfit.person_id);
  const wardrobeHref = `${routes.outfits(spaceKey, tripId)}${
    wearer ? `?who=${wearer.id}` : ""
  }#outfit-${outfit.id}`;
  const worn = outfit.plans.map((plan) => plan.day);
  // Whose it is matters once there are more people to dress.
  const whose = people.length > 1 ? wearer?.name : undefined;
  const dressing = dressingFor({
    spaceKey,
    outfit,
    links,
    packingItems,
    people,
  });
  // The weather is about what she would go out in: the choice that counts.
  const goesOut = wornInEach(dressing.look)[shownChoice(outfit) - 1];

  return (
    <Dressing
      // A look next door is another room, not this one with new clothes.
      key={outfit.id}
      {...dressing}
    >
      <Keep
        tripId={tripId}
        who={wearer?.id}
        days={(worn.length > 0 ? worn : [outfit.day ?? ""]).join(" ")}
      />
      <DressingRoom
        name={outfit.name}
        wardrobe={wardrobe && <Suspense>{wardrobe}</Suspense>}
        weather={
          <Suspense>
            <OutfitWeather
              spaceKey={spaceKey}
              tripId={tripId}
              outfit={outfit}
              wornFor={outfit.plans}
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
            whose={whose}
            line={wornLine(outfit, outfit.plans) ?? undefined}
            one={{ name: outfit.name }}
            tools={
              <>
                {tools && <div className="contents max-xl:hidden">{tools}</div>}
                <LookMenu
                  about={
                    <AboutLook
                      spaceKey={spaceKey}
                      outfit={outfit}
                      people={people}
                      activities={activities}
                      days={eachDay(trip.start_date, trip.end_date)}
                    />
                  }
                  person={wearer?.name}
                >
                  {wearer && (
                    <FigurePicker
                      name={wearer.name}
                      avatar={wearer.avatar}
                      onChange={setAvatar.bind(null, spaceKey, wearer.id)}
                    />
                  )}
                </LookMenu>
              </>
            }
            add={
              <>
                <AddItem />
                <Link
                  href={closeHref ?? wardrobeHref}
                  aria-label="Close, back to all looks"
                  className="strip-tool px-2.5 xl:hidden"
                >
                  <X className="size-5" aria-hidden />
                </Link>
              </>
            }
          />
        </div>
      </DressingRoom>
    </Dressing>
  );
}
