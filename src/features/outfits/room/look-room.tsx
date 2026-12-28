import { notFound } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { listActivities } from "@/features/itinerary/queries";
import { TitleBar } from "@/features/navigation/title-bar";
import { listPackingItems } from "@/features/packing/queries";
import { setAvatar } from "@/features/spaces/actions";
import { FigurePicker } from "@/features/spaces/figure-picker";
import { listPeople } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import { eachDay } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { shownChoice, wornInEach } from "../choices";
import { wornElsewhere } from "../find";
import { slotFor } from "../garments";
import { inTripOrder } from "../looks";
import { OutfitWeather } from "../outfit-weather";
import { buildOutfitViews, getOutfitLinks, type OutfitView } from "../queries";
import { wornLine } from "../when";
import { AboutLook } from "./about-look";
import { AddItem } from "./add-item";
import { Dressing } from "./dressing";
import { dressingFor } from "./dressing-for";
import { DressingRoom } from "./dressing-room";
import { LookMenu } from "./look-menu";
import { occasionOf } from "./occasion";
import { Room, type View } from "./scenery";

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
  closeHref = `${routes.outfits(spaceKey, tripId)}#outfit-${outfitId}`,
  views,
  place,
  view,
}: {
  spaceKey: string;
  tripId: string;
  outfitId: string;
  /**
   * The trip's looks, beside her where there is room. With `data-columns="2"`
   * on it, it gets the width for two on a very wide screen.
   */
  wardrobe?: ReactNode;
  /** Every look on its shelf: "Every day" in the View menu. */
  closeHref?: string;
  /** More lines for the View menu, after "Every day". */
  views?: ReactNode;
  /** Moves a look without a plan in its day; stands with its name and plans. */
  place?: ReactNode;
  /** What is outside the window. */
  view?: View;
}) {
  const [trip, links, packingItems, people, activities] = await Promise.all([
    getTrip(spaceKey, tripId),
    getOutfitLinks(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    listPeople(spaceKey),
    listActivities(spaceKey, tripId),
  ]);
  const all = buildOutfitViews(links, packingItems, activities);
  const outfit = all.find((candidate) => candidate.id === outfitId);
  if (!outfit) notFound();

  const wearer = people.find((person) => person.id === outfit.person_id);
  const hers = inTripOrder(
    all.filter(({ person_id }) => person_id === outfit.person_id),
  );
  const at = hers.indexOf(outfit);
  const nextTo = (look: OutfitView | undefined, which: string) =>
    look && {
      name: inShort(look.name),
      label: `The look ${which}, ${look.name}`,
      href: routes.outfit(spaceKey, tripId, look.id),
    };
  const dressing = dressingFor({
    spaceKey,
    outfit,
    links,
    packingItems,
    people,
    occasion: occasionOf({
      spaceKey,
      tripId,
      outfit,
      plans: outfit.plans,
      activities,
    }),
    elsewhere: wornElsewhere(outfit, hers),
  });
  // The weather is about what she would go out in: the choice that counts.
  const goesOut = wornInEach(dressing.look)[shownChoice(outfit) - 1];

  return (
    <Room wardrobe={wardrobe && <Suspense>{wardrobe}</Suspense>}>
      <Dressing
        // A look next door is dressed afresh, not this one with new clothes.
        key={outfit.id}
        {...dressing}
      >
        <DressingRoom
          name={outfit.name}
          view={view}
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
              line={
                wornLine(outfit, outfit.plans) ?? wearer?.name ?? "For anyone"
              }
              one={{
                name: outfit.name,
                before: nextTo(hers[at - 1], "before"),
                after: nextTo(hers[at + 1], "after"),
              }}
              tools={
                <LookMenu
                  everyHref={closeHref}
                  views={views}
                  about={
                    <AboutLook
                      spaceKey={spaceKey}
                      outfit={outfit}
                      people={people}
                      activities={activities}
                      days={eachDay(trip.start_date, trip.end_date)}
                      place={place}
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
              }
              add={<AddItem />}
            />
          </div>
        </DressingRoom>
      </Dressing>
    </Room>
  );
}

/** "Dinner in town" is "Dinner" where it only names the look next door. */
const inShort = (name: string) =>
  name.split(/ (?:in|at|on|to|with|for|by|and|&) |, /i)[0];
