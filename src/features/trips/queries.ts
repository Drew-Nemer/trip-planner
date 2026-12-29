import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { forLeg, legOf } from "@/features/packing/leg";
import { inOrder } from "@/features/stops/route";
import type { Trip } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";

export type TripSummary = Trip & {
  /** The trip's stops in travel order. */
  places: string[];
  /** For the way home once the household is packing for it. */
  packed: number;
  toPack: number;
};

/** A space's trips, soonest first, each with its stops and packing progress. */
export async function listTrips(spaceKey: string): Promise<TripSummary[]> {
  const client = db(spaceKey);
  const [trips, stops, items] = await Promise.all([
    client.from("trips").select("*").order("start_date").then(unwrap),
    client.from("stops").select("*").then(unwrap),
    client
      .from("packing_items")
      .select("trip_id, packed, home, home_only")
      .then(unwrap),
  ]);
  return trips.map((trip) => {
    const mine = forLeg(
      items.filter((item) => item.trip_id === trip.id),
      legOf(trip),
    );
    return {
      ...trip,
      places: inOrder(stops.filter((stop) => stop.trip_id === trip.id)).map(
        (stop) => stop.place,
      ),
      packed: mine.filter((item) => item.packed).length,
      toPack: mine.length,
    };
  });
}

export const getTrip = cache(
  async (spaceKey: string, tripId: string): Promise<Trip> => {
    // A malformed id can never match, and Postgres would reject it as a uuid.
    if (!/^[0-9a-f-]{36}$/i.test(tripId)) notFound();
    const trip = unwrap(
      await db(spaceKey)
        .from("trips")
        .select("*")
        .eq("id", tripId)
        .maybeSingle(),
    );
    if (!trip) notFound();
    return trip;
  },
);
