import "server-only";
import { tripMenu } from "@/features/navigation/queries";
import { sceneryFor } from "@/features/pictures/scenery";
import { figureOf } from "@/features/spaces/avatar";
import { listStops } from "@/features/stops/queries";
import { visitorNow } from "@/lib/visitor-clock";
import { minutesOf, placeAtEnd } from "../place";
import { EVERYONE } from "../wardrobe/hrefs";
import type { WardrobeProps } from "../wardrobe/read";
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

  if (slides.length === 0) {
    // The outline of her where the trip goes: a tap dresses the first look.
    const [scene] = sceneryFor({
      places: [trip.name, ...stops.map(({ place }) => place)],
      plans: activities,
    });
    return (
      <Carousel
        slides={[
          {
            key: "first",
            title: "No looks yet",
            day: trip.start_date,
            when: "Tap her for the first one",
            dressed: [],
            started: null,
            ...behind(null, { scene, light: "day" }),
            toDress: {
              day: trip.start_date,
              place: placeAtEnd("morning", []),
              wearer: person?.id ?? null,
            },
          },
        ]}
        opensOn={0}
        faces={[]}
        who={person?.id ?? null}
        menu={menu}
      />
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
