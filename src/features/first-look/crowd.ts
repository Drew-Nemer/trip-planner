import "server-only";
import type { Look } from "@/features/outfits/croquis/croquis";
import { stylingFor } from "@/features/outfits/croquis/croquis";
import { lookWith } from "@/features/outfits/croquis/details";
import type { Scene } from "@/features/pictures/scenery";
import { type Figure, figureOf } from "@/features/spaces/avatar";
import { PLAIN_CLOTHES } from "@/features/spaces/plain-clothes";
import { listPeople } from "@/features/spaces/queries";
import { tripScene } from "@/features/trips/scenes";
import type { Trip } from "@/lib/database.types";

/** Someone standing in a trip's scenery, in what they wear first on it. */
export type Standing = {
  id: string;
  name: string;
  figure: Figure;
  looks: Look[];
};

/**
 * A trip as a place with everyone in it, also whoever is in none of its
 * plans yet: they have only just been added, or are the one to invite.
 */
export async function crowdOf(
  spaceKey: string,
  trip: Trip,
): Promise<{ scene: Scene; people: Standing[] }> {
  const people = await listPeople(spaceKey);
  const { scene, going } = await tripScene(spaceKey, trip, people);
  return {
    scene,
    people: people.map(({ id, name, avatar }) => {
      const figure = figureOf(avatar);
      const dressed = going.find((goer) => goer.id === id);
      return {
        id,
        name,
        figure: {
          ...figure,
          ...stylingFor(dressed?.styling ?? "", figure.hair),
        },
        looks:
          dressed?.pieces.flatMap(
            (piece) => lookWith(piece.name, piece.slot, piece.look) ?? [],
          ) ?? PLAIN_CLOTHES,
      };
    }),
  };
}
