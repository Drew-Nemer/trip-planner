"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db, unwrap, unwrapRow } from "@/lib/db";
import { id } from "@/lib/forms";

const ids = z.array(id).max(50);

/**
 * What is worn for a plan from now on: `on` goes on and `off` comes off it.
 * The other way round undoes it. A look that was only started for the plan
 * goes when a real one is picked.
 */
export async function wearFor(
  spaceKey: string,
  planId: string,
  change: {
    on: string[];
    off: string[];
    /** Whose started look goes: null for one that is nobody's. */
    who?: string | null;
  },
) {
  const client = db(spaceKey);
  const plan = unwrapRow(
    await client
      .from("activities")
      .select("id, space_id")
      .eq("id", id.parse(planId))
      .single(),
  );
  const on = ids.parse(change.on);
  const off = ids.parse(change.off);
  if (on.length > 0) {
    unwrap(
      await client.from("outfit_activities").upsert(
        on.map((outfit_id) => ({
          outfit_id,
          activity_id: plan.id,
          space_id: plan.space_id,
        })),
        { ignoreDuplicates: true },
      ),
    );
  }
  if (off.length > 0) {
    unwrap(
      await client
        .from("outfit_activities")
        .delete()
        .eq("activity_id", plan.id)
        .in("outfit_id", off),
    );
  }
  if (change.who !== undefined) {
    const worn = unwrap(
      await client
        .from("outfit_activities")
        .select("outfit_id")
        .eq("activity_id", plan.id),
    );
    await dropStarted(
      spaceKey,
      worn.map(({ outfit_id }) => outfit_id),
      change.who,
    );
  }
  refresh();
}

/** Called when the stage is left: a look with nothing done to it goes. */
export async function leaveLook(spaceKey: string, outfitId: string) {
  if (await dropStarted(spaceKey, [id.parse(outfitId)])) refresh();
}

/**
 * Takes away those of these looks that were started and left at that: nothing
 * on, no name, no note, no second choice, and for one plan at most. Anything
 * somebody has said about a look keeps it. Returns whether any went.
 */
async function dropStarted(
  spaceKey: string,
  outfitIds: string[],
  /** Only this person's, where somebody else may be dressing right now. */
  who?: string | null,
): Promise<boolean> {
  if (outfitIds.length === 0) return false;
  const client = db(spaceKey);
  const [looks, items, plans] = await Promise.all([
    client
      .from("outfits")
      .select("id, person_id")
      .in("id", outfitIds)
      .is("name", null)
      .is("styling", null)
      .is("inspo", null)
      .is("notes", null)
      .eq("choice_count", 1)
      .eq("locked", false)
      .then(unwrap),
    client
      .from("outfit_items")
      .select("outfit_id")
      .in("outfit_id", outfitIds)
      .then(unwrap),
    client
      .from("outfit_activities")
      .select("outfit_id")
      .in("outfit_id", outfitIds)
      .then(unwrap),
  ]);
  const started = looks.filter(
    (look) =>
      (who === undefined || look.person_id === who) &&
      !items.some(({ outfit_id }) => outfit_id === look.id) &&
      plans.filter(({ outfit_id }) => outfit_id === look.id).length <= 1,
  );
  if (started.length === 0) return false;
  unwrap(
    await client
      .from("outfits")
      .delete()
      .in(
        "id",
        started.map((look) => look.id),
      ),
  );
  return true;
}
