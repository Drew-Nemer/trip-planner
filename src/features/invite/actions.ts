"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { saveSpaceToAccount, setMe } from "@/features/accounts/actions";
import { saveSpaceIfSignedIn } from "@/features/accounts/save";
import { tripHome } from "@/features/navigation/trip-home";
import { insertPerson } from "@/features/spaces/create";
import { sameName } from "@/features/spaces/names";
import { listPeople } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import { keepName } from "@/features/welcome/actions";
import { type ActionResult, blankable, id, parseForm, text } from "@/lib/forms";
import { routes } from "@/lib/routes";
import { NEW_GUEST } from "./guest";

const name = text(40);

/** The person by that name, added when nobody here has it yet. */
async function personCalled(spaceKey: string, called: string, newId?: string) {
  const people = await listPeople(spaceKey);
  const known = people.find((person) => sameName(person.name, called));
  return known?.id ?? (await insertPerson(spaceKey, called, newId));
}

/**
 * Adds someone to plan for. They need not have opened anything yet. The page
 * brings their id, because the link it sends already says who it is for.
 */
export async function addToTrip(
  spaceKey: string,
  personId: string,
  called: string,
) {
  await personCalled(spaceKey, name.parse(called), id.parse(personId));
  refresh();
}

/** Says who sends the invite, when they have skipped their name until now. */
export async function nameSender(
  spaceKey: string,
  personId: string,
  called: string,
) {
  await keepName(spaceKey, personId, called);
  refresh();
}

const answer = z.object({
  who: blankable(z.union([id, z.literal(NEW_GUEST)])).optional(),
  name: blankable(name).optional(),
  how: z.enum(["google", "open"]).default("open"),
});

/**
 * Lets a guest in: this device remembers which one they are, and the trip
 * opens. With Google the household is saved to their account on the way.
 */
export async function joinTrip(
  spaceKey: string,
  tripId: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(answer, formData);
  if ("failure" in parsed) return parsed.failure;
  const { who, name, how } = parsed.data;
  const guest =
    who === NEW_GUEST ? name && (await personCalled(spaceKey, name)) : who;
  if (guest) await setMe(spaceKey, guest);
  if (how === "google") {
    // Goes to Google, unless they are signed in already. It leads back to
    // the invite, which knows them by then and opens the trip.
    await saveSpaceToAccount(spaceKey, routes.join(spaceKey, tripId));
  } else {
    await saveSpaceIfSignedIn(spaceKey);
  }
  redirect(await tripHome(spaceKey, await getTrip(spaceKey, tripId)));
}
