import "server-only";
import { BASE_CLOTHES, whoWalks } from "@/features/board/stops";
import { listActivities } from "@/features/itinerary/queries";
import { slotFor } from "@/features/outfits/garments";
import type { WornPiece } from "@/features/outfits/outfit-figure";
import {
  buildOutfitViews,
  getOutfitLinks,
  shownPieces,
} from "@/features/outfits/queries";
import { forLeg, legOf } from "@/features/packing/leg";
import { listPackingItems } from "@/features/packing/queries";
import type { BuildingName } from "@/features/pictures/building-files";
import { planBuilding } from "@/features/pictures/buildings";
import { type Scene, sceneryFor } from "@/features/pictures/scenery";
import { type Figure, figureOf } from "@/features/spaces/avatar";
import { inOrder } from "@/features/stops/route";
import type { Activity, Person, Stop, Trip } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";
import { firstLook, whoComes } from "./first-look";
import { sortTrips } from "./order";

/** Someone in the picture of a trip, in what they wear first. */
export type Goer = {
  id: string;
  name: string;
  figure: Figure;
  pieces: WornPiece[];
  styling: string | null;
};

export type TripScene = Trip & {
  scene: Scene;
  /** How much is still to pack, for the way home once that is on. */
  left: number;
  going: Goer[];
  /** Where they stay, when a plan says so. */
  stay: BuildingName | null;
};

export type PastTrip = Trip & { scene: Scene };

type Told = Pick<Activity, "title" | "location" | "status" | "category">;

function sceneOf(trip: Trip, stops: Stop[], plans: Told[]): Scene {
  return sceneryFor({
    places: [trip.name, ...inOrder(stops).map(({ place }) => place)],
    // The road there says nothing about the place.
    plans: plans.filter(({ category }) => category !== "travel"),
  })[0];
}

async function withPeople(
  spaceKey: string,
  trip: Trip,
  stops: Stop[],
  people: Person[],
): Promise<TripScene> {
  const [plans, items, links] = await Promise.all([
    listActivities(spaceKey, trip.id),
    listPackingItems(spaceKey, trip.id),
    getOutfitLinks(spaceKey, trip.id),
  ]);
  const outfits = buildOutfitViews(links, items, plans);
  const lead = whoWalks(people, outfits)?.id;
  const stay = plans.find(
    ({ category, status }) => category === "lodging" && status !== "skipped",
  );
  return {
    ...trip,
    scene: sceneOf(trip, stops, plans),
    left: forLeg(items, legOf(trip)).filter(({ packed }) => !packed).length,
    stay: stay ? planBuilding(stay) : null,
    going: whoComes(people, plans).map((person) => {
      const look = firstLook(outfits, person.id, lead);
      const pieces = look ? shownPieces(look) : [];
      return {
        id: person.id,
        name: person.name,
        figure: figureOf(person.avatar),
        pieces:
          pieces.length > 0
            ? pieces.map((piece) => ({
                id: piece.id,
                name: piece.name,
                slot: slotFor(piece),
                look: piece.look,
              }))
            : BASE_CLOTHES,
        styling: look?.styling ?? null,
      };
    }),
  };
}

/** One trip as a picture, for a page that is about it alone. */
export async function tripScene(
  spaceKey: string,
  trip: Trip,
  people: Person[],
): Promise<TripScene> {
  const stops = await db(spaceKey)
    .from("stops")
    .select("*")
    .eq("trip_id", trip.id)
    .then(unwrap);
  return withPeople(spaceKey, trip, stops, people);
}

/**
 * The household's trips as pictures: the coming ones, soonest first, with
 * everyone dressed for them, and the ones that are over as a place only.
 */
export async function listTripScenes(
  spaceKey: string,
  people: Person[],
  today: string,
): Promise<{ coming: TripScene[]; past: PastTrip[] }> {
  const client = db(spaceKey);
  const [trips, stops] = await Promise.all([
    client.from("trips").select("*").order("start_date").then(unwrap),
    client.from("stops").select("*").then(unwrap),
  ]);
  const { next, later, past } = sortTrips(trips, today);
  const stopsOf = (trip: Trip) =>
    stops.filter(({ trip_id }) => trip_id === trip.id);
  const [coming, told] = await Promise.all([
    Promise.all(
      (next ? [next, ...later] : []).map((trip) =>
        withPeople(spaceKey, trip, stopsOf(trip), people),
      ),
    ),
    past.length === 0
      ? []
      : client
          .from("activities")
          .select("trip_id, title, location, status, category")
          .in(
            "trip_id",
            past.map(({ id }) => id),
          )
          .then(unwrap),
  ]);
  return {
    coming,
    past: past.map((trip) => ({
      ...trip,
      scene: sceneOf(
        trip,
        stopsOf(trip),
        told.filter(({ trip_id }) => trip_id === trip.id),
      ),
    })),
  };
}
