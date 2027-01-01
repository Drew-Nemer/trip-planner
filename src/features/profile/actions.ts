"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db, unwrap, unwrapRow } from "@/lib/db";
import { id, text } from "@/lib/forms";

/**
 * Renames a person. Their things and looks stay theirs. Returns their name as
 * it is now: another one when somebody else renamed them since `was`, or null
 * when they were taken out.
 */
export async function renamePerson(
  spaceKey: string,
  personId: string,
  name: string,
  /** The name as it was when the typing began. */
  was?: string,
): Promise<string | null> {
  const people = () => db(spaceKey).from("people");
  let change = people()
    .update({ name: text(40).parse(name) })
    .eq("id", id.parse(personId));
  if (was !== undefined) change = change.eq("name", text(40).parse(was));
  const [renamed] = unwrap(await change.select("name"));
  const [person] = renamed
    ? [renamed]
    : unwrap(await people().select("name").eq("id", personId));
  refresh();
  return person?.name ?? null;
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
