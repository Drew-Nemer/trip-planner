"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { asName, placeIn } from "@/features/first-look/place";
import { tripHome } from "@/features/navigation/trip-home";
import { saveBag } from "@/features/packing/actions";
import { listHouseholdBags } from "@/features/packing/queries";
import { addPet } from "@/features/pets/actions";
import { listPets } from "@/features/pets/queries";
import { householdName } from "@/features/spaces/names";
import { getSpace, listPeople } from "@/features/spaces/queries";
import { insertTrip } from "@/features/trips/create";
import { listTrips } from "@/features/trips/queries";
import { db, unwrap } from "@/lib/db";
import { type ActionResult, id, parseForm, text } from "@/lib/forms";
import { routes } from "@/lib/routes";
import { bagNameFor, usualThings } from "./usual";

/** A pet's care notes come later; the form for a pet expects them named. */
const NO_CARE_NOTES = { feeding: "", medication: "", vet: "", notes: "" };

/** "This is you": keeps the name and goes on. The figure saves itself. */
export async function sayName(
  spaceKey: string,
  personId: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(z.object({ name: text(40) }), formData);
  if ("failure" in parsed) return parsed.failure;
  await keepName(spaceKey, personId, parsed.data.name);
  redirect(routes.welcome(spaceKey, "along"));
}

/** Keeps what someone is called, and lets the household's name follow. */
export async function keepName(
  spaceKey: string,
  personId: string,
  typed: string,
) {
  const name = text(40).parse(typed);
  const person = id.parse(personId);
  const [space, people] = await Promise.all([
    getSpace(spaceKey),
    listPeople(spaceKey),
  ]);
  if (people.some((each) => each.id === person && each.name !== name)) {
    const client = db(spaceKey);
    unwrap(await client.from("people").update({ name }).eq("id", person));
    // The household is named after its people until someone renames it.
    if (space.name === householdName(people.map((each) => each.name))) {
      const now = people.map((each) => (each.id === person ? name : each.name));
      unwrap(
        await client
          .from("spaces")
          .update({ name: householdName(now) })
          .eq("access_key", spaceKey),
      );
    }
  }
}

/** "What usually comes along": the bags are this person's, the pets everyone's. */
export async function keepUsual(
  spaceKey: string,
  personId: string,
  formData: FormData,
): Promise<ActionResult> {
  const picked = usualThings(formData);
  // Coming back to this step must not make a second suitcase or a second cat.
  const [bags, pets] = await Promise.all([
    listHouseholdBags(spaceKey),
    listPets(spaceKey),
  ]);
  const saves = [
    ...picked.bags
      .filter(
        (kind) =>
          !bags.some((bag) => bag.kind === kind && bag.person_id === personId),
      )
      .map((kind) =>
        saveBag(
          spaceKey,
          asForm({
            name: bagNameFor(kind),
            kind,
            color: "",
            person_id: personId,
          }),
        ),
      ),
    ...picked.pets
      .filter((pet) => !pets.some((each) => each.kind === pet.kind))
      .map((pet) =>
        addPet(
          spaceKey,
          asForm({
            ...NO_CARE_NOTES,
            ...pet,
            starter: "on",
            usual_care: "along",
          }),
        ),
      ),
  ];
  const failed = (await Promise.all(saves)).find((result) => !result.ok);
  if (failed) return failed;
  redirect(routes.welcome(spaceKey, "trip"));
}

/**
 * "Where to first?", and every new trip after it. It goes by what was typed
 * until it is renamed. The first one has the household's bags along already,
 * since those were picked a moment ago as what usually comes.
 */
export async function startTrip(
  spaceKey: string,
  formData: FormData,
): Promise<ActionResult> {
  const typed = formData.get("place");
  if (typeof typed === "string") {
    const name = asName(typed);
    formData.set("name", name.slice(0, 80));
    formData.set("place", placeIn(name));
  }
  formData.set("notes", "");
  const earlier = await listTrips(spaceKey);
  const saved = await insertTrip(spaceKey, formData);
  if ("failure" in saved) return saved.failure;
  if (earlier.length === 0) await bringEveryBag(spaceKey, saved.trip.id);
  redirect(await tripHome(spaceKey, saved.trip));
}

async function bringEveryBag(spaceKey: string, tripId: string) {
  const bags = await listHouseholdBags(spaceKey);
  if (bags.length === 0) return;
  unwrap(
    await db(spaceKey)
      .from("trip_bags")
      .insert(
        bags.map(({ id, space_id }) => ({
          bag_id: id,
          trip_id: tripId,
          space_id,
        })),
      ),
  );
}

function asForm(fields: Record<string, string>): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return form;
}
