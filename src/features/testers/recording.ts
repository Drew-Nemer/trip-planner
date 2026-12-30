import "server-only";
import { heldMe } from "@/features/spaces/me";
import { getSpace } from "@/features/spaces/queries";
import { db, unwrap } from "@/lib/db";
import type { Step } from "./steps";

/**
 * Who this phone is, for the database to look up among the testers. It checks
 * by itself that the person belongs to the household.
 */
export async function personHere(spaceKey: string) {
  return heldMe((await getSpace(spaceKey)).id);
}

export type Recording = { is_on: boolean; kept: number };

/** Null for everyone who isn't a tester of the app. */
export async function recordingHere(
  spaceKey: string,
): Promise<Recording | null> {
  const person = await personHere(spaceKey);
  return unwrap(
    await db(spaceKey).rpc("recording", { person }),
  ) as Recording | null;
}

/** Keeps them, and says whether to go on. */
export async function recordSteps(spaceKey: string, steps: Step[]) {
  const person = await personHere(spaceKey);
  return unwrap(await db(spaceKey).rpc("record_steps", { person, steps }));
}
