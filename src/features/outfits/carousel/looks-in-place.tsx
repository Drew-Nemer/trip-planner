import "server-only";
import { Empty } from "@/components/empty";
import { AREA_ICONS } from "@/components/icons";
import { frost } from "@/components/kit/day";
import { AddAnything } from "@/features/add-plan/add-anything";
import { tripMenu } from "@/features/navigation/queries";
import { TitleBar } from "@/features/navigation/title-bar";
import { sceneryFor } from "@/features/pictures/scenery";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import { figureOf } from "@/features/spaces/avatar";
import { listStops } from "@/features/stops/queries";
import { visitorNow } from "@/lib/visitor-clock";
import { minutesOf } from "../place";
import { EVERYONE } from "../wardrobe/hrefs";
import type { WardrobeProps } from "../wardrobe/read";
import { WardrobeView } from "../wardrobe/wardrobe";
import { whoseLook } from "../whose-look";
import { Carousel } from "./carousel";
import { daysOf } from "./days-of";
import { behind, lightOf, sceneOf } from "./place-behind";
import { openAt, slidesFor } from "./slides";

/** Outfits as a carousel: every look where it is worn, one after the other. */
export async function LooksInPlace({
  search,
  ...wardrobe
}: WardrobeProps & { search: { who?: string; at?: string } }) {
  const { spaceKey, trip, people, person, activities, outfits, days } =
    wardrobe;
  const [stops, menu, stamp] = await Promise.all([
    listStops(spaceKey, trip.id),
    tripMenu(spaceKey, trip.id),
    visitorNow(),
  ]);
  const everyone = search.who === EVERYONE && people.length > 1;
  const shown = everyone ? people : [person];
  const slides = slidesFor({ days, outfits, activities, people, shown });

  if (!slides.some(({ dressed }) => dressed.length > 0)) {
    const [scene] = sceneryFor({ places: [trip.name], plans: activities });
    return (
      <>
        <TitleBar
          spaceKey={spaceKey}
          tripId={trip.id}
          title="Outfits"
          tools={<WardrobeView {...wardrobe} />}
          add={<AddAnything page="outfits" who={person?.id} />}
        />
        <div className="relative grid min-h-dvh place-items-center px-4">
          <SceneryPicture scene={scene} />
          <div className={`${frost("open")} relative rounded-3xl`}>
            <Empty icon={AREA_ICONS.outfits} title="No looks yet">
              Tap + for the first one. Here it stands in the place it is for,
              and a swipe goes on to the next.
            </Empty>
          </div>
        </div>
      </>
    );
  }

  const placeOn = await daysOf(trip, days, activities, stops);
  const now = stamp && {
    today: stamp.slice(0, 10),
    minutes: minutesOf(stamp.slice(11)),
  };
  return (
    <Carousel
      slides={slides.map(({ plan, minutes, ...slide }) => {
        const { scenes, sun } = placeOn(slide.day);
        return {
          ...slide,
          ...behind(plan, {
            scene: sceneOf(plan, scenes),
            light: lightOf(minutes, sun),
          }),
          toDress:
            plan && slide.dressed.length === 0
              ? {
                  plan: { id: plan.id, title: plan.title, goers: plan.goers },
                  wearer: whoseLook({
                    plan,
                    people: shown.flatMap((one) => one ?? []),
                    looks: outfits,
                    worn: [],
                  }),
                }
              : null,
        };
      })}
      opensOn={openAt(slides, search.at, now || null)}
      faces={people.map(({ id, name, avatar }) => ({
        id,
        name,
        figure: figureOf(avatar),
      }))}
      who={everyone ? EVERYONE : (person?.id ?? null)}
      menu={menu}
    />
  );
}
