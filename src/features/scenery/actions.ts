"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { SCENES } from "@/features/pictures/scene-names";
import type { Scene } from "@/features/pictures/scenery";
import { db, unwrap } from "@/lib/db";
import { id } from "@/lib/forms";

const picked = z.enum(SCENES).nullable();

/**
 * Keeps the scenery someone picked, for everyone on the trip: at the stop it
 * was picked for, or at the trip when it has none. Null lets the app pick
 * again, also where the whole trip had a pick from before it had stops.
 */
export async function pickScenery(
  spaceKey: string,
  tripId: string,
  stopId: string | null,
  scene: Scene | null,
) {
  const scenery = picked.parse(scene);
  const trip = id.parse(tripId);
  const client = db(spaceKey);
  if (stopId) {
    unwrap(
      await client
        .from("stops")
        .update({ scenery })
        .eq("id", id.parse(stopId))
        .eq("trip_id", trip),
    );
  }
  if (!stopId || !scenery) {
    unwrap(await client.from("trips").update({ scenery }).eq("id", trip));
  }
  refresh();
}
