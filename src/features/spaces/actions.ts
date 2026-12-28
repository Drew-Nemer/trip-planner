"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { getAccount } from "@/features/accounts/queries";
import { saveSpaceIfSignedIn } from "@/features/accounts/save";
import {
  BUILDS_OFFERED,
  HAIR_STYLES,
} from "@/features/outfits/croquis/croquis";
import { locateTrip } from "@/features/travel/locate-trip";
import { db, unwrap } from "@/lib/db";
import {
  type ActionResult,
  blankable,
  id,
  ok,
  parseForm,
  text,
} from "@/lib/forms";
import { routes } from "@/lib/routes";
import { insertPerson, openSpace } from "./create";
import { householdName, NO_NAME } from "./names";
import { getSpace } from "./queries";

/** Makes a household for these people and opens its first-time steps. */
async function begin(people: string[]): Promise<never> {
  const spaceKey = await openSpace({ name: householdName(people) }, people);
  if (!spaceKey) throw new Error("A new space was refused");
  // Someone signed in gets their new space saved to their account.
  await saveSpaceIfSignedIn(spaceKey);
  redirect(routes.welcome(spaceKey));
}

/** Starts planning with nothing to fill in; a name is asked for next. */
export async function startSpace() {
  const account = await getAccount();
  await begin([account?.name ?? NO_NAME]);
}

/** A household of its own for trips with somebody else. */
export async function startSpaceWith(
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(z.object({ name: text(40) }), formData);
  if ("failure" in parsed) return parsed.failure;
  const account = await getAccount();
  return begin([account?.name ?? NO_NAME, parsed.data.name]);
}

export async function addPerson(
  spaceKey: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(z.object({ name: text(40) }), formData);
  if ("failure" in parsed) return parsed.failure;
  await insertPerson(spaceKey, parsed.data.name);
  refresh();
  return ok;
}

export async function removePerson(spaceKey: string, personId: string) {
  unwrap(
    await db(spaceKey).from("people").delete().eq("id", id.parse(personId)),
  );
  refresh();
}

const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const figure = z.object({
  skin: color.optional(),
  build: z.enum(BUILDS_OFFERED).optional(),
  hair: z.object({ style: z.enum(HAIR_STYLES), color }),
});

/** Saves how a person's figure is drawn. */
export async function setAvatar(
  spaceKey: string,
  personId: string,
  avatar: unknown,
) {
  unwrap(
    await db(spaceKey)
      .from("people")
      .update({ avatar: figure.parse(avatar) })
      .eq("id", id.parse(personId)),
  );
  refresh();
}

/** Later trips get their drive the next time one of their plans changes. */
const MOST_TRIPS = 4;

const homePlace = z.object({ home: blankable(text(200)) });

/**
 * Saves where the household's trips start from, or forgets it when left
 * blank. The drives from there are worked out afterwards, for the trips that
 * are not over yet.
 */
export async function saveHome(
  spaceKey: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(homePlace, formData);
  if ("failure" in parsed) return parsed.failure;
  const { home } = parsed.data;
  const space = await getSpace(spaceKey);
  if (home !== space.home) {
    unwrap(
      await db(spaceKey)
        .from("spaces")
        .update({
          home,
          home_lat: null,
          home_lon: null,
          home_located_as: null,
        })
        .eq("id", space.id),
    );
    after(async () => {
      // A day of slack, because "today" depends on where they are.
      const yesterday = new Date(Date.now() - 86_400_000)
        .toISOString()
        .slice(0, 10);
      const trips = unwrap(
        await db(spaceKey)
          .from("trips")
          .select("id")
          .gte("end_date", yesterday)
          .order("start_date")
          .limit(MOST_TRIPS),
      );
      for (const trip of trips) await locateTrip(spaceKey, trip.id);
    });
  }
  refresh();
  return ok;
}
