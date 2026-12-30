import "server-only";
import { buildItinerary } from "@/features/itinerary/days";
import { listActivities } from "@/features/itinerary/queries";
import { listLeavingTicks } from "@/features/leaving/queries";
import { buildOutfitViews, getOutfitLinks } from "@/features/outfits/queries";
import { listPackingItems } from "@/features/packing/queries";
import { listPeople } from "@/features/spaces/queries";
import { listStops } from "@/features/stops/queries";
import { layOutRoute, legOn } from "@/features/stops/route";
import { getPlanTimings } from "@/features/travel/queries";
import { countryOf, getSkyPlace } from "@/features/weather/forecast";
import { townFor } from "@/features/weather/town-for";
import type { Trip } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";
import type { TripFacts } from "./compose";
import { isThePlace } from "./zone";

/** Reads what a trip's reminders are made of. Null for a trip that is gone. */
export async function readTripFacts(
  spaceKey: string,
  tripId: string,
  /** The zone the household's phone was in when the app was last opened. */
  onPhone: string | null,
): Promise<(TripFacts & { trip: Trip }) | null> {
  const [trip] = unwrap(
    await db(spaceKey).from("trips").select("*").eq("id", tripId),
  );
  if (!trip) return null;
  const [stops, plans, timings, people, links, items, ticks] =
    await Promise.all([
      listStops(spaceKey, tripId),
      listActivities(spaceKey, tripId),
      getPlanTimings(spaceKey, tripId, true),
      listPeople(spaceKey),
      getOutfitLinks(spaceKey, tripId),
      listPackingItems(spaceKey, tripId),
      listLeavingTicks(spaceKey, tripId),
    ]);

  const legs = layOutRoute(
    stops,
    buildItinerary(trip, plans).map(({ day }) => day),
  );
  const zones = new Map<string, string>();
  await Promise.all(
    legs.map(async ({ stop, from, to }) => {
      const town = townFor(stop.place, plans);
      const [place, country] = await Promise.all([
        getSkyPlace(town),
        countryOf(town),
      ]);
      if (!place) return;
      const found = { lat: place.latitude, lon: place.longitude };
      const isMeant = isThePlace(town, found, {
        isCertain: country !== null,
        plans: plans.flatMap(({ day, lat, lon }) =>
          lat !== null && lon !== null && from <= day && day <= to
            ? [{ lat, lon }]
            : [],
        ),
      });
      if (isMeant) zones.set(stop.id, place.timezone);
    }),
  );
  return {
    trip,
    stops,
    plans,
    timings,
    people,
    looks: buildOutfitViews(links, items, plans),
    items,
    ticks,
    zoneOf: (day, atHome) => {
      const stop = legOn(legs, day)?.stop;
      const there = stop ? (zones.get(stop.id) ?? null) : null;
      // They set off from home by the clock at home. A phone sets its own clock
      // when they travel, so it is next best where the place is uncertain.
      return atHome ? (onPhone ?? there) : (there ?? onPhone);
    },
  };
}
