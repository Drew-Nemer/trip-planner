"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { saveSpaceIfSignedIn } from "@/features/accounts/save";
import {
  BUILDS_OFFERED,
  HAIR_STYLES,
} from "@/features/outfits/croquis/croquis";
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
import { openSpace } from "./create";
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

  const spaceKey = await openSpace(
    { name: `${names.join(" & ")}’s trips` },
    names,
  );
  if (!spaceKey) throw new Error("A new space was refused");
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
