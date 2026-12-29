import "server-only";
import { whoWalks } from "@/features/board/stops";
import { listActivities } from "@/features/itinerary/queries";
import type { Look } from "@/features/outfits/croquis/croquis";
import { stylingFor } from "@/features/outfits/croquis/croquis";
import { lookWith } from "@/features/outfits/croquis/details";
import { slotFor } from "@/features/outfits/garments";
import {
  buildOutfitViews,
  getOutfitLinks,
  shownPieces,
} from "@/features/outfits/queries";
import { listPackingItems } from "@/features/packing/queries";
import { type Scene, sceneryFor } from "@/features/pictures/scenery";
import { type Figure, figureOf } from "@/features/spaces/avatar";
import { PLAIN_CLOTHES } from "@/features/spaces/plain-clothes";
import { listPeople } from "@/features/spaces/queries";
import { listStops } from "@/features/stops/queries";
import { firstLook } from "@/features/trips/first-look";
import type { Trip } from "@/lib/database.types";

/** Someone standing in a trip's scenery, in what they wear first on it. */
export type Standing = {
  id: string;
  name: string;
  figure: Figure;
  looks: Look[];
};

/** A trip as a place with its people in it. */
export async function crowdOf(
  spaceKey: string,
  trip: Pick<Trip, "id" | "name">,
): Promise<{ scene: Scene; people: Standing[] }> {
  const [people, stops, plans, items, links] = await Promise.all([
    listPeople(spaceKey),
    listStops(spaceKey, trip.id),
    listActivities(spaceKey, trip.id),
    listPackingItems(spaceKey, trip.id),
    getOutfitLinks(spaceKey, trip.id),
  ]);
  const [scene] = sceneryFor({
    places: [trip.name, ...stops.map(({ place }) => place)],
    plans: plans.filter(({ category }) => category !== "travel"),
  });
  const outfits = buildOutfitViews(links, items, plans);
  const lead = whoWalks(people, outfits)?.id;
  return {
    scene,
    people: people.map(({ id, name, avatar }) => {
      const figure = figureOf(avatar);
      const outfit = firstLook(outfits, id, lead);
      const looks = outfit
        ? shownPieces(outfit).flatMap(
            (piece) => lookWith(piece.name, slotFor(piece), piece.look) ?? [],
          )
        : [];
      return {
        id,
        name,
        figure: outfit
          ? { ...figure, ...stylingFor(outfit.styling ?? "", figure.hair) }
          : figure,
        looks: looks.length > 0 ? looks : PLAIN_CLOTHES,
      };
    }),
  };
}
