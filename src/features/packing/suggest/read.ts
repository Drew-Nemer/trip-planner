import "server-only";
import { cache } from "react";
import { listActivities } from "@/features/itinerary/queries";
import { getOutfitLinks } from "@/features/outfits/queries";
import { sceneryFor } from "@/features/pictures/scenery";
import { listPeople } from "@/features/spaces/queries";
import { listStops } from "@/features/stops/queries";
import { inOrder, layOutRoute } from "@/features/stops/route";
import { getTrip } from "@/features/trips/queries";
import {
  countryOf,
  getRouteForecast,
  getUsualWeather,
} from "@/features/weather/forecast";
import { townFor } from "@/features/weather/town-for";
import { saidGoers } from "@/features/who-goes/who-goes";
import type { Trip } from "@/lib/database.types";
import { eachDay } from "@/lib/dates";
import { db, unwrap } from "@/lib/db";
import {
  type Earlier,
  joinSkies,
  type Sky,
  skyFrom,
  skyFromUsual,
  type TripFacts,
} from "./facts";

/**
 * Gathers what suggestions are made from. They are a nicety: when something
 * can't be read there are none, and the page never waits for them. Hand the
 * promise to `SuggestedThings` without awaiting it. The packing page and the
 * panel behind the plus ask for the same trip, and it is read once.
 */
export const readTripFacts = cache(
  async (spaceKey: string, tripId: string): Promise<TripFacts | null> => {
    try {
      return await gather(spaceKey, tripId);
    } catch (error) {
      console.error("No packing suggestions:", error);
      return null;
    }
  },
);

async function gather(spaceKey: string, tripId: string): Promise<TripFacts> {
  const [trip, stops, activities, { outfits }, people] = await Promise.all([
    getTrip(spaceKey, tripId),
    listStops(spaceKey, tripId),
    listActivities(spaceKey, tripId),
    getOutfitLinks(spaceKey, tripId),
    listPeople(spaceKey),
  ]);
  const goersOf = saidGoers(people);
  const days = eachDay(trip.start_date, trip.end_date);
  const places = stops.map((stop) => stop.place);
  const plans = activities.filter((plan) => plan.status !== "skipped");
  const [skies, abroad, earlier] = await Promise.all([
    Promise.all(
      layOutRoute(stops, days).map(({ stop, from, to }) =>
        skyOver(townFor(stop.place, plans), from, to),
      ),
    ),
    Promise.all([...new Set(places)].map(ifAbroad)),
    readEarlier(spaceKey, trip),
  ]);
  return {
    starts: trip.start_date,
    days: days.length,
    scene: sceneryFor({ places: [trip.name, ...places], plans })[0],
    sky: joinSkies(skies.filter((sky) => sky !== null)),
    // Only what is needed: a plan also holds addresses and booking codes.
    plans: plans.map((plan) => ({
      title: plan.title,
      category: plan.category,
      location: plan.location,
      travel_mode: plan.travel_mode,
      goers: goersOf(plan),
    })),
    abroad: abroad.filter((stop) => stop !== null),
    styling: outfits.flatMap(({ person_id, styling }) =>
      styling ? [{ personId: person_id, text: styling }] : [],
    ),
    earlier,
  };
}

/** The weather at one stop: its forecast or, too far ahead, a usual year. */
async function skyOver(
  place: string,
  from: string,
  to: string,
): Promise<Sky | null> {
  const forecast = await getRouteForecast([{ place, from, to }]);
  const sky = forecast && skyFrom(forecast);
  if (sky) return sky;
  const usual = await getUsualWeather(place, from, to);
  return usual && skyFromUsual(usual, from);
}

/** Where the household can go without a passport, being from the US. */
const AT_HOME = new Set(["US", "PR", "VI", "GU", "MP"]);

/** Countries with the same two flat pins as at home. */
const SAME_PLUGS = new Set(
  "AW BB BM BS BZ CA CO CR CU DO EC GT HN HT JM JP KY LR MX NI PA PH SV TT TW VE".split(
    " ",
  ),
);

async function ifAbroad(
  place: string,
): Promise<TripFacts["abroad"][number] | null> {
  const country = await countryOf(place);
  if (!country || AT_HOME.has(country)) return null;
  return { town: townOf(place), otherPlugs: !SAME_PLUGS.has(country) };
}

/** "Stowe, VT" is Stowe to anyone who has been there. */
const townOf = (place: string) => place.split(",")[0].trim();

/** The last trips say enough about what someone usually takes. */
const TRIPS_BACK = 3;

async function readEarlier(spaceKey: string, trip: Trip): Promise<Earlier[]> {
  const client = db(spaceKey);
  const today = new Date().toISOString().slice(0, 10);
  const trips = unwrap(
    await client
      .from("trips")
      .select("id")
      .lt("start_date", trip.start_date)
      // A trip still to come says what is planned, not what was taken.
      .lte("start_date", today)
      .order("start_date", { ascending: false })
      .limit(TRIPS_BACK),
  );
  if (trips.length === 0) return [];
  const ids = trips.map(({ id }) => id);
  const [items, stops] = await Promise.all([
    client
      .from("packing_items")
      .select("name, person_id, trip_id")
      .in("trip_id", ids)
      // What was bought on the way is not what was packed.
      .eq("home_only", false)
      .then(unwrap),
    client.from("stops").select("*").in("trip_id", ids).then(unwrap),
  ]);
  return ids.flatMap((id) => {
    const [first] = inOrder(stops.filter((stop) => stop.trip_id === id));
    return items
      .filter((item) => item.trip_id === id)
      .map(({ name, person_id }) => ({
        name,
        person_id,
        town: first ? townOf(first.place) : null,
      }));
  });
}
