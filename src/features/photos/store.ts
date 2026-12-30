import "server-only";
import { cache } from "react";
import type { PlanPhoto } from "@/lib/database.types";
import { db, unwrapOrNone, unwrapRow } from "@/lib/db";
import { type ActionResult, ok } from "@/lib/forms";
import { routes } from "@/lib/routes";
import { fromBytea, toBytea } from "./bytea";
import { MOST_BYTES, pictureType } from "./bytes";
import type { PhotoKind } from "./kinds";

/**
 * The address of each plan's photo, or of the picture of its ticket, for the
 * plans that have one. None when they can't be read: the plans still show.
 */
export const listPhotos = cache(
  async (
    spaceKey: string,
    tripId: string,
    kind: PhotoKind = "photo",
  ): Promise<Map<string, string>> => {
    const photos = unwrapOrNone(
      await db(spaceKey)
        .from("plan_photos")
        // Never the picture: a list only needs to know that there is one.
        .select("activity_id, changed_at")
        .eq("trip_id", tripId)
        .eq("kind", kind)
        .is("left_at", null),
      "Photos",
    );
    return new Map(
      photos.map(({ activity_id, changed_at }) => [
        activity_id,
        routes.photo(
          spaceKey,
          tripId,
          activity_id,
          kind,
          Date.parse(changed_at),
        ),
      ]),
    );
  },
);

/** One plan's picture, or null when it has none that shows. */
export async function readPhoto(
  spaceKey: string,
  planId: string,
  kind: PhotoKind,
) {
  const { data: photo, error } = await db(spaceKey)
    .from("plan_photos")
    .select("picture, type")
    .eq("activity_id", planId)
    .eq("kind", kind)
    .is("left_at", null)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return photo && { bytes: fromBytea(photo.picture), type: photo.type };
}

/**
 * Keeps a picture with a plan, as its photo or as its ticket. One the traveller added takes the place
 * of whatever was there. One from an email only fills an empty spot: when
 * there is already a photo, or she took one off, it is quietly left out.
 */
export async function keepPhoto(
  spaceKey: string,
  planId: string,
  bytes: Uint8Array,
  source: PlanPhoto["source"],
  kind: PhotoKind = "photo",
): Promise<ActionResult> {
  const type = pictureType(bytes);
  if (!type) return { ok: false, error: "That file isn’t a photo." };
  if (bytes.length > MOST_BYTES) {
    return { ok: false, error: "That photo is too big." };
  }
  const client = db(spaceKey);
  const plan = unwrapRow(
    await client
      .from("activities")
      .select("trip_id, space_id")
      .eq("id", planId)
      .single(),
  );
  const { error } = await client.from("plan_photos").upsert(
    {
      ...plan,
      activity_id: planId,
      kind,
      picture: toBytea(bytes),
      type,
      source,
      left_at: null,
    },
    {
      onConflict: "activity_id,space_id,kind",
      ignoreDuplicates: source === "email",
    },
  );
  // The household's limit, which the database says in plain words.
  if (error?.code === "PT409") return { ok: false, error: error.message };
  if (error) throw new Error(error.message);
  return ok;
}
