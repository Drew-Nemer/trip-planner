"use server";

import { RedirectType, redirect } from "next/navigation";
import type { Outfit } from "@/lib/database.types";
import { id } from "@/lib/forms";
import { routes } from "@/lib/routes";
import {
  addOutfit,
  deleteOutfit,
  type OutfitFor,
  setOutfitWorn,
} from "./actions";
import { partOf } from "./place";
import { getOutfitLinks } from "./queries";

/**
 * A look to dress for a plan, or for a place in a day. One that was started
 * for it earlier and has nothing on yet is used again, so that looking in
 * twice leaves one behind.
 */
export async function startLook(
  spaceKey: string,
  tripId: string,
  wornFor: NonNullable<OutfitFor>,
  personId: string | null,
): Promise<string> {
  const { outfits, items, activities } = await getOutfitLinks(
    spaceKey,
    id.parse(tripId),
  );
  const isBare = ({ id }: { id: string }) =>
    !items.some((worn) => worn.outfit_id === id);
  const plansOf = (outfitId: string) =>
    activities
      .filter((link) => link.outfit_id === outfitId)
      .map((link) => link.activity_id);
  const isForIt = (look: Outfit) =>
    typeof wornFor === "string"
      ? plansOf(look.id).includes(wornFor)
      : plansOf(look.id).length === 0 &&
        look.day === wornFor.day &&
        look.day_place !== null &&
        partOf(look.day_place) === partOf(wornFor.place);
  const bare = outfits.find(
    (look) => look.person_id === personId && isBare(look) && isForIt(look),
  );
  return bare?.id ?? addOutfit(spaceKey, tripId, wornFor, personId, "");
}

/**
 * Wears a look that is there already in place of one that was only started,
 * for the same plans. The started one goes, and the other is on the stage.
 */
export async function wearInstead(
  spaceKey: string,
  tripId: string,
  startedId: string,
  outfitId: string,
  activityIds: string[],
) {
  for (const activityId of activityIds) {
    await setOutfitWorn(spaceKey, outfitId, activityId, true);
  }
  await deleteOutfit(spaceKey, startedId);
  redirect(
    routes.outfit(spaceKey, id.parse(tripId), outfitId),
    RedirectType.replace,
  );
}
