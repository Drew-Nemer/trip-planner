"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db, unwrap, unwrapRow } from "@/lib/db";
import { id, text } from "@/lib/forms";

/** Renames a person. Their things and looks stay theirs. */
export async function renamePerson(
  spaceKey: string,
  personId: string,
  name: string,
) {
  unwrap(
    await db(spaceKey)
      .from("people")
      .update({ name: text(40).parse(name) })
      .eq("id", id.parse(personId)),
  );
  refresh();
}

const details = z
  .object({
    birth_year: z.int().nullable(),
    sex: z.enum(["female", "male", "other"]).nullable(),
  })
  .partial();

/** Saves an optional detail about a person. */
export async function changePerson(
  spaceKey: string,
  personId: string,
  changes: z.input<typeof details>,
) {
  // It throws when somebody has removed the person meanwhile.
  unwrapRow(
    await db(spaceKey)
      .from("people")
      .update(details.parse(changes))
      .eq("id", id.parse(personId))
      .select("id")
      .single(),
  );
  refresh();
}

/** Renames the household. The name shows on its pages and in a saved account. */
export async function renameSpace(spaceKey: string, name: string) {
  // The key in the request is what picks the row; no other space can match.
  unwrap(
    await db(spaceKey)
      .from("spaces")
      .update({ name: text(80).parse(name) })
      .eq("access_key", spaceKey),
  );
  refresh();
}
