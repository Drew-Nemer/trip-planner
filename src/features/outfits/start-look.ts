"use server";

import { RedirectType, redirect } from "next/navigation";
import { db, unwrap } from "@/lib/db";
import { id } from "@/lib/forms";
import { routes } from "@/lib/routes";
import { addOutfit, deleteOutfit, setOutfitWorn } from "./actions";

/**
 * A look to dress for a plan. One that was started for it earlier and has
 * nothing on yet is used again, so that looking in twice leaves one behind.
 */
export async function startLook(
  spaceKey: string,
  tripId: string,
  activityId: string,
  personId: string | null,
): Promise<string> {
  const started = unwrap(
    await db(spaceKey)
      .from("outfits")
      .select(
        "id, person_id, outfit_items(outfit_id), outfit_activities!inner()",
      )
      .eq("trip_id", id.parse(tripId))
      .eq("outfit_activities.activity_id", id.parse(activityId)),
  );
  const bare = started?.find(
    (look) => look.person_id === personId && look.outfit_items.length === 0,
  );
  return bare?.id ?? addOutfit(spaceKey, tripId, activityId, personId, "");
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
