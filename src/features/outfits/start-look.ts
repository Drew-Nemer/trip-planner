"use server";

import { RedirectType, redirect } from "next/navigation";
import type { Outfit } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";
import { id } from "@/lib/forms";
import { routes } from "@/lib/routes";
import { addOutfit, moveLook, type OutfitFor, setOutfitWorn } from "./actions";
import { leaveLook } from "./pick-look/actions";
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

/** What changes when another look is worn instead of the one on the stage. */
export type Instead = {
  /** The look on the stage, with nothing on. */
  startedId: string;
  /** The one that is worn now, and the plans it was not worn for before. */
  outfitId: string;
  on: string[];
  /** The plans that the look on the stage was for. */
  off: string[];
  /** Where the look on the stage is in its days, without its plans. */
  stays: Spot;
  /** Where it was before. */
  was: Spot;
};
type Spot = { day: string | null; place: number | null };

/**
 * Wears a look that is there already in place of the one on the stage, for the
 * same plans. The one on the stage goes if it was only started. With a name, a
 * note or another choice it says something, and stays on its day without them.
 */
export async function wearInstead(
  spaceKey: string,
  tripId: string,
  { startedId, outfitId, on, off, stays }: Instead,
) {
  for (const activityId of on) {
    await setOutfitWorn(spaceKey, outfitId, activityId, true);
  }
  await moveLook(spaceKey, startedId, { on: [], off, own: stays });
  await leaveLook(spaceKey, startedId);
  redirect(
    routes.outfit(spaceKey, id.parse(tripId), outfitId),
    RedirectType.replace,
  );
}

/** Undo for `wearInstead`. Says whether the look that was on the stage stayed. */
export async function wearAsBefore(
  spaceKey: string,
  { startedId, outfitId, on, off, was }: Instead,
): Promise<boolean> {
  const stayed = unwrap(
    await db(spaceKey)
      .from("outfits")
      .select("id")
      .eq("id", id.parse(startedId)),
  );
  if (stayed.length > 0) {
    await moveLook(spaceKey, startedId, { on: off, off: [], own: was });
  }
  for (const activityId of on) {
    await setOutfitWorn(spaceKey, outfitId, activityId, false);
  }
  return stayed.length > 0;
}
