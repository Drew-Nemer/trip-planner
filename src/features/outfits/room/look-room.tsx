import { notFound } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { PackingTone } from "@/components/kit/day";
import { listActivities } from "@/features/itinerary/queries";
import { TitleBar } from "@/features/navigation/title-bar";
import { Keep } from "@/features/navigation/trip-place";
import { bagOwner, sortBags } from "@/features/packing/bags";
import { listBags, listPackingItems } from "@/features/packing/queries";
import type { ViewChoice } from "@/features/schedule/view-button";
import { setAvatar } from "@/features/spaces/actions";
import { FigurePicker } from "@/features/spaces/figure-picker";
import { listPeople } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import { eachDay } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { shownChoice, wornInEach } from "../choices";
import { wornElsewhere } from "../find";
import { slotFor } from "../garments";
import { OutfitWeather } from "../outfit-weather";
import { LeavesNothing } from "../pick-look/leave-look";
import { buildOutfitViews, getOutfitLinks } from "../queries";
import { wornLine } from "../when";
import { AboutLook } from "./about-look";
import { AddItem } from "./add-item";
import { Dressing } from "./dressing";
import { dressingFor } from "./dressing-for";
import { DressingRoom } from "./dressing-room";
import { LookMenu, OpenAbout } from "./look-menu";
import { occasionOf } from "./occasion";
import { OneYouHave } from "./one-you-have";
import { Room } from "./scenery";
import { WhoseLook } from "./whose-look";
import { WindowView } from "./window-view";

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
  views,
  place,
  others,
  looks,
}: {
  spaceKey: string;
  tripId: string;
  outfitId: string;
  /**
   * The trip's looks, beside her where there is room. With `data-columns="2"`
   * on it, it gets the width for two on a very wide screen.
   */
  wardrobe?: ReactNode;
  /** The ways to look at her looks, for the View button. */
  views: ViewChoice[];
  /** The other people's looks: lines for the same panel. */
  others?: ReactNode;
  /** The looks one can step through, by id, in the order of the trip. */
  looks: string[];
  /** Moves a look without a plan in its day; stands with its name and plans. */
  place?: ReactNode;
}) {
  const [trip, links, packingItems, bags, people, activities] =
    await Promise.all([
      getTrip(spaceKey, tripId),
      getOutfitLinks(spaceKey, tripId),
      listPackingItems(spaceKey, tripId),
      listBags(spaceKey, tripId),
      listPeople(spaceKey),
      listActivities(spaceKey, tripId),
    ]);
  const all = buildOutfitViews(links, packingItems, activities);
  const outfit = all.find((candidate) => candidate.id === outfitId);
  if (!outfit) notFound();

  const wearer = people.find((person) => person.id === outfit.person_id);
  const worn = outfit.plans.map((plan) => plan.day);
  // Whose it is matters once there are more people to dress.
  const whose = people.length > 1 ? wearer?.name : undefined;
  const when = wornLine(outfit, outfit.plans);
  const isAnyones = !wearer && people.length > 1;
  const whoseLook = {
    spaceKey,
    outfitId: outfit.id,
    people: people.map(({ id, name, avatar }) => ({ id, name, avatar })),
  };
  const at = looks.indexOf(outfit.id);
  const shelves = views.find(({ value }) => value === "all");
  const nextTo = (id: string | undefined, which: string) => {
    const look = id && all.find((candidate) => candidate.id === id);
    return look
      ? {
          name: inShort(look.name),
          label: `The outfit ${which}, ${look.name}`,
          href: routes.outfit(spaceKey, tripId, look.id),
        }
      : undefined;
  };
  const dressing = dressingFor({
    spaceKey,
    outfit,
    links,
    packingItems,
    // Two people can each have a "Suitcase": someone else's says whose it is.
    bags: sortBags(bags.onTrip, people).map((bag) => {
      const owner = bagOwner(bag, people);
      return owner && bag.person_id !== outfit.person_id
        ? { ...bag, name: `${owner}’s ${bag.name.toLowerCase()}` }
        : bag;
    }),
    people,
    occasion: occasionOf({
      spaceKey,
      tripId,
      outfit,
      plans: outfit.plans,
      activities,
    }),
    elsewhere: wornElsewhere(
      outfit,
      looks.flatMap(
        (id) =>
          all.find(
            (each) => each.id === id && each.person_id === outfit.person_id,
          ) ?? [],
      ),
    ),
  });
  // The weather is about what she would go out in: the choice that counts.
  const goesOut = wornInEach(dressing.look)[shownChoice(outfit) - 1];

  return (
    <PackingTone trip={trip}>
      <Room wardrobe={wardrobe && <Suspense>{wardrobe}</Suspense>}>
        <Keep
          tripId={tripId}
          who={wearer?.id}
          days={(worn.length > 0 ? worn : [outfit.day ?? ""]).join(" ")}
        />
        {outfit.pieces.length === 0 && (
          <LeavesNothing
            key={`leave ${outfit.id}`}
            spaceKey={spaceKey}
            outfitId={outfit.id}
          />
        )}
        <Dressing
          // A look next door is dressed afresh, not this one with new clothes.
          key={outfit.id}
          {...dressing}
        >
          <DressingRoom
            name={outfit.name}
            view={
              <Suspense>
                <WindowView
                  spaceKey={spaceKey}
                  trip={trip}
                  outfit={outfit}
                  activities={activities}
                />
              </Suspense>
            }
            instead={
              isAnyones ? (
                <WhoseLook {...whoseLook} />
              ) : (
                <OneYouHave
                  spaceKey={spaceKey}
                  outfit={outfit}
                  others={all}
                  people={people}
                />
              )
            }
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
                // A look without a name is called after its day: once is enough.
                line={
                  when === outfit.name
                    ? undefined
                    : (when ?? (wearer ? undefined : "For anyone"))
                }
                one={{
                  name: outfit.name,
                  onName: <OpenAbout name={outfit.name} />,
                  back: shelves && {
                    label: "Back to all outfits",
                    href: shelves.href,
                  },
                  before: nextTo(looks[at - 1], "before"),
                  after: nextTo(at < 0 ? undefined : looks[at + 1], "after"),
                }}
                tools={
                  <LookMenu
                    views={views}
                    others={others}
                    about={
                      <AboutLook
                        spaceKey={spaceKey}
                        outfit={outfit}
                        all={all}
                        activities={activities}
                        days={eachDay(trip.start_date, trip.end_date)}
                        place={place}
                        whose={
                          isAnyones && <WhoseLook {...whoseLook} inPanel />
                        }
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
    </PackingTone>
  );
}

/** "Dinner in town" is "Dinner" where it only names the look next door. */
const inShort = (name: string) =>
  name.split(/ (?:in|at|on|to|with|for|by|and|&) |, /i)[0];
