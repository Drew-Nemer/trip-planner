"use server";

import { randomBytes } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { saveSpaceIfSignedIn } from "@/features/accounts/save";
import {
  BUILDS_OFFERED,
  HAIR_STYLES,
} from "@/features/outfits/croquis/croquis";
import { locateTrip } from "@/features/travel/locate-trip";
import { db, unwrap, unwrapRow } from "@/lib/db";
import {
  type ActionResult,
  blankable,
  id,
  ok,
  parseForm,
  text,
} from "@/lib/forms";
import { routes } from "@/lib/routes";
import { getSpace } from "./queries";

const newSpace = z.object({
  your_name: text(40),
  partner_name: blankable(text(40)),
});

export async function createSpace(formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(newSpace, formData);
  if ("failure" in parsed) return parsed.failure;
  const names = [parsed.data.your_name, parsed.data.partner_name].filter(
    (name): name is string => name !== null,
  );

  // The key is the only thing that opens this space, so it is long and random.
  const spaceKey = randomBytes(24).toString("base64url");
  const client = db(spaceKey);
  const space = unwrapRow(
    await client
      .from("spaces")
      .insert({ access_key: spaceKey, name: `${names.join(" & ")}’s trips` })
      .select("id")
      .single(),
  );
  unwrap(
    await client
      .from("people")
      .insert(names.map((name) => ({ space_id: space.id, name }))),
  );
  // Someone signed in gets their new space saved to their account.
  await saveSpaceIfSignedIn(spaceKey);
  redirect(routes.space(spaceKey));
}

const person = z.object({ name: text(40) });

export async function addPerson(
  spaceKey: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(person, formData);
  if ("failure" in parsed) return parsed.failure;
  const space = await getSpace(spaceKey);
  unwrap(
    await db(spaceKey)
      .from("people")
      .insert({ space_id: space.id, name: parsed.data.name }),
  );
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
