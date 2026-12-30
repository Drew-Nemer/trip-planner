import "server-only";
import { io } from "next/cache";
import { townIn } from "@/features/day-list/town";
import { mapQuery } from "@/features/itinerary/maps";
import { listActivities } from "@/features/itinerary/queries";
import { getShownTimings } from "@/features/itinerary/shown-timings";
import { slotFor } from "@/features/outfits/garments";
import {
  buildOutfitViews,
  getOutfitLinks,
  shownPieces,
} from "@/features/outfits/queries";
import { sortBags } from "@/features/packing/bags";
import { detailsOf } from "@/features/packing/details";
import { listBags, listPackingItems } from "@/features/packing/queries";
import { planBuilding } from "@/features/pictures/buildings";
import { landOn, landsOf } from "@/features/pictures/lands";
import { sunTimes } from "@/features/sky/sun";
import { figureOf } from "@/features/spaces/avatar";
import { listPeople } from "@/features/spaces/queries";
import { listStops } from "@/features/stops/queries";
import { layOutRoute, legOn } from "@/features/stops/route";
import { getTrip } from "@/features/trips/queries";
import { getSkyPlace } from "@/features/weather/forecast";
import { townFor } from "@/features/weather/town-for";
import type { Stamp } from "@/lib/clock";
import { eachDay } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { visitorNow } from "@/lib/visitor-clock";
import type { CheckoutProps } from "./checkout";
import { type Leaving, leavingAt, leavingsOf } from "./leavings";
import { listLeavingTicks } from "./queries";
import { placeToGo } from "./way";
import { rideWord } from "./words";
import { walksOutIn } from "./worn";

/** Who gifts are mostly for, until someone has said. */
const USUALLY_FOR = ["Us", "Mom", "Dad", "A friend"];
const MOST_NAMES = 8;

/** The day asked for, or the one on their mind, or the next one there is. */
function pick(leavings: Leaving[], now: Stamp, day?: string): Leaving {
  return (
    leavings.find((leaving) => leaving.day === day) ??
    leavingAt(leavings, now)?.leaving ??
    leavings.find((leaving) => leaving.day >= now.slice(0, 10)) ??
    leavings[leavings.length - 1]
  );
}

/** From where the phone is, since they are standing at the door. */
const directionsTo = (place: string) =>
  `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination: place })}`;

/** Everything the check for one leaving shows, and which days have one. */
export async function getCheckout(
  spaceKey: string,
  tripId: string,
  { day, fromPacking }: { day?: string; fromPacking: boolean },
): Promise<CheckoutProps & { leavingDays: string[] }> {
  // Asked before anything is read, and by each visit anew.
  await io();
  const readAt = new Date().toISOString();
  const [trip, stops, plans, links, items, ticks, people, bags, timings, now] =
    await Promise.all([
      getTrip(spaceKey, tripId),
      listStops(spaceKey, tripId),
      listActivities(spaceKey, tripId),
      getOutfitLinks(spaceKey, tripId),
      listPackingItems(spaceKey, tripId),
      listLeavingTicks(spaceKey, tripId),
      listPeople(spaceKey),
      listBags(spaceKey, tripId),
      getShownTimings(spaceKey, tripId),
      visitorNow(),
    ]);
  const leavings = leavingsOf(trip, plans, stops, timings);
  const leaving = pick(
    leavings,
    now ?? new Date().toISOString().slice(0, 16),
    day,
  );

  const legs = layOutRoute(stops, eachDay(trip.start_date, trip.end_date));
  const placeOn = (on: string) => legOn(legs, on)?.stop.place;
  const stays = plans.filter(
    ({ category, status }) =>
      category === "lodging" && status !== "idea" && status !== "skipped",
  );
  const stay = stays.find(({ end_day }) => end_day === leaving.day);
  // Where they still are, not where that day ends.
  const town =
    (stay && placeOn(stay.day)) ??
    placeOn(leaving.day) ??
    plans.map((plan) => townIn(plan.location)).find(Boolean) ??
    null;
  const next = stays.find(
    (one) => one.day <= leaving.day && (one.end_day ?? "") > leaving.day,
  );
  const ride = plans.find(({ id }) => id === leaving.ride?.id) ?? null;
  const nextStay = next && mapQuery(next, placeOn(leaving.day));
  const goingTo = placeToGo(ride, placeOn(leaving.day), nextStay ?? null);
  const after = nextStay ?? ride?.arrives_at ?? null;

  const looks = walksOutIn(buildOutfitViews(links, items, plans), leaving);
  const leavers = people.flatMap((person) => {
    const look = looks.find((one) => one.person_id === person.id);
    const pieces = look ? shownPieces(look) : [];
    if (!look || pieces.length === 0) return [];
    return {
      id: person.id,
      name: person.name,
      figure: figureOf(person.avatar),
      styling: look.styling,
      pieces: pieces.map((piece) => ({
        id: piece.id,
        name: piece.name,
        slot: slotFor(piece),
        look: piece.look,
      })),
    };
  });

  const giftsFor = items.flatMap((item) => detailsOf(item).for ?? []);
  return {
    spaceKey,
    tripId,
    tripStart: trip.start_date,
    leaving,
    leavingDays: leavings.map((one) => one.day),
    state: { items, ticks, packingHome: trip.repacking_since !== null },
    readAt,
    said: ticks.filter(({ step }) => step !== null),
    worn: leavers.flatMap(({ pieces }) => pieces.map(({ id }) => id)),
    people: people.map(({ id, name }) => ({ id, name })),
    leavers,
    bags: sortBags(bags.onTrip, people).map(
      ({ id, name, kind, color, inside }) => ({
        id,
        name,
        kind,
        color,
        inside,
      }),
    ),
    whoFor: [...new Set([...giftsFor, ...USUALLY_FOR])].slice(0, MOST_NAMES),
    ride,
    word: ride && rideWord(ride),
    scene: landOn(landsOf({ trip, stops, plans }), stay?.day ?? leaving.day)
      .scene,
    sun: sunTimes(
      town ? await getSkyPlace(townFor(town, plans)) : null,
      leaving.day,
    ),
    building:
      (leaving.kind !== "start" && stay && planBuilding(stay)) || "house",
    directions: goingTo && directionsTo(goingTo),
    onward: after && directionsTo(after),
    back: fromPacking
      ? routes.packing(spaceKey, tripId)
      : `${routes.trip(spaceKey, tripId)}?day=${leaving.day}`,
    packing: routes.packing(spaceKey, tripId),
    nowOnServer: now,
  };
}
