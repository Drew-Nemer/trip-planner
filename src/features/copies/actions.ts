"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { saveSpaceIfSignedIn } from "@/features/accounts/save";
import { locateTrip } from "@/features/travel/locate-trip";
import { db, unwrap } from "@/lib/db";
import { type ActionResult, id } from "@/lib/forms";
import { routes } from "@/lib/routes";
import {
  deletedTrips,
  type HouseholdCopy,
  householdCopy,
  idsIn,
  keptUntil,
  rowsOfTrip,
  withNewIds,
} from "./copy";
import { nameOfCopy } from "./copy-name";
import { listCopies } from "./queries";

/** What Postgres answers when a row with that id is already there. */
const TAKEN = "23505";

/** Everything in the household now. */
async function household(spaceKey: string): Promise<HouseholdCopy> {
  return householdCopy.parse(unwrap(await db(spaceKey).rpc("export_space")));
}

/** One kept copy in full. */
async function keptCopy(
  spaceKey: string,
  copyId: string,
): Promise<HouseholdCopy | null> {
  const rows = unwrap(
    await db(spaceKey)
      .from("space_snapshots")
      .select("data")
      .eq("id", id.parse(copyId)),
  );
  return rows.length === 0 ? null : householdCopy.parse(rows[0].data);
}

/** A deleted trip's last kept copy, or undefined when there is none. */
async function lastKept(spaceKey: string, tripId: string) {
  return deletedTrips(await listCopies(spaceKey), []).find(
    (trip) => trip.id === tripId,
  );
}

/** What a deleted trip was called and until when it can come back, if it can. */
export async function whatWasDeleted(
  spaceKey: string,
  tripId: string,
): Promise<{ name: string; until: string } | null> {
  const lost = await lastKept(spaceKey, tripId);
  return lost
    ? { name: lost.name, until: keptUntil(lost.copy.taken_at).toISOString() }
    : null;
}

/**
 * Puts a deleted trip back as it was last kept, and opens it. It only adds.
 * A trip that is already back, because the other person was first, is opened
 * as it is.
 */
export async function bringTripBack(
  spaceKey: string,
  tripId: string,
): Promise<ActionResult> {
  const now = await household(spaceKey);
  const there = idsIn(now.tables);
  if (there.has(tripId)) redirect(routes.trip(spaceKey, tripId));

  const lost = await lastKept(spaceKey, tripId);
  const copy = lost && (await keptCopy(spaceKey, lost.copy.id));
  const rows = copy && rowsOfTrip(copy.tables, tripId, there);
  if (!rows) return { ok: false, error: "No copy has this trip any more." };

  const client = db(spaceKey);
  const added = await client.rpc("add_from_copy", { tables: rows });
  if (added.error?.code !== TAKEN) {
    unwrap(added);
    return openAgain(spaceKey, tripId);
  }
  // An id of it is in use, here or in another household. New ones, then.
  const renamed = withNewIds(rows);
  unwrap(await client.rpc("add_from_copy", { tables: renamed }));
  return openAgain(spaceKey, String(renamed.trips[0].id));
}

/** A copy holds no reminders, so they are written again for the trip. */
function openAgain(spaceKey: string, tripId: string): never {
  after(() => locateTrip(spaceKey, tripId));
  redirect(routes.trip(spaceKey, tripId));
}

/** Opens a copy as a household of its own, beside the one it was made of. */
async function openBeside(copy: HouseholdCopy, day: string): Promise<never> {
  // The key is the only thing that opens this space, so it is long and random.
  const spaceKey = randomBytes(24).toString("base64url");
  const name = nameOfCopy(String(copy.space.name ?? "Trips"), day);
  unwrap(
    await db(spaceKey).rpc("restore_space", {
      data: {
        ...copy,
        space: { ...copy.space, name },
        tables: withNewIds(copy.tables),
      },
    }),
  );
  await saveSpaceIfSignedIn(spaceKey);
  redirect(routes.space(spaceKey));
}

/** `day` is "Dec 28", in the words the page used for that copy. */
export async function openKeptCopy(
  spaceKey: string,
  copyId: string,
  day: string,
): Promise<ActionResult> {
  const copy = await keptCopy(spaceKey, copyId);
  if (!copy) return { ok: false, error: "That copy is gone." };
  return openBeside(copy, day);
}

/** The same with a downloaded file. Nothing in it is trusted. */
export async function openCopyFile(
  text: string,
  day: string,
): Promise<ActionResult> {
  let copy: HouseholdCopy;
  try {
    copy = householdCopy.parse(JSON.parse(text));
  } catch {
    return { ok: false, error: "That file isn’t a copy of your trips." };
  }
  return openBeside(copy, day);
}
