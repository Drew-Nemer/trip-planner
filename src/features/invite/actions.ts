"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { setMe } from "@/features/accounts/actions";
import { googleSignInOn } from "@/features/accounts/queries";
import { saveSpaceIfSignedIn } from "@/features/accounts/save";
import { tripHome } from "@/features/navigation/trip-home";
import { insertPerson } from "@/features/spaces/create";
import { sameName } from "@/features/spaces/names";
import { listPeople } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import { type ActionResult, parseForm, text } from "@/lib/forms";
import { routes } from "@/lib/routes";

const name = text(40);

/** The person by that name, added when nobody here has it yet. */
async function personCalled(spaceKey: string, called: string) {
  const people = await listPeople(spaceKey);
  const known = people.find((person) => sameName(person.name, called));
  return known?.id ?? (await insertPerson(spaceKey, called));
}

/** Adds someone to plan for. They need not have opened anything yet. */
export async function addToTrip(spaceKey: string, called: string) {
  await personCalled(spaceKey, name.parse(called));
  refresh();
}

/** "Which one is you?": a tap on a figure. */
export async function joinAs(
  spaceKey: string,
  tripId: string,
  personId: string,
) {
  await setMe(spaceKey, personId);
  // Already signed in, there is nothing left to offer.
  const saved = await saveSpaceIfSignedIn(spaceKey);
  const offer = !saved && (await googleSignInOn());
  redirect(
    offer
      ? routes.join(spaceKey, tripId, "keep")
      : await tripHome(spaceKey, await getTrip(spaceKey, tripId)),
  );
}

/** "Someone else": their name, and they are in. */
export async function joinAsNew(
  spaceKey: string,
  tripId: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(z.object({ name }), formData);
  if ("failure" in parsed) return parsed.failure;
  await joinAs(
    spaceKey,
    tripId,
    await personCalled(spaceKey, parsed.data.name),
  );
  return { ok: true };
}
