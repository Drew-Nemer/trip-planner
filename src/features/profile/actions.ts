"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db, unwrap } from "@/lib/db";
import {
  type ActionResult,
  blankable,
  deletedMeanwhile,
  id,
  ok,
  parseForm,
  text,
} from "@/lib/forms";
import { EARLIEST_BIRTH_YEAR } from "./details";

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

/** Saves a person's two optional details. */
export async function updatePerson(
  spaceKey: string,
  personId: string,
  formData: FormData,
): Promise<ActionResult> {
  const thisYear = new Date().getUTCFullYear();
  const yearHint = `use a year from ${EARLIEST_BIRTH_YEAR} to ${thisYear}, or leave it empty`;
  const parsed = parseForm(
    z.object({
      birth_year: blankable(
        z.coerce
          .number(yearHint)
          .int(yearHint)
          .min(EARLIEST_BIRTH_YEAR, yearHint)
          .max(thisYear, yearHint),
      ),
      sex: blankable(z.enum(["female", "male", "other"])),
    }),
    formData,
  );
  if ("failure" in parsed) return parsed.failure;
  if (!parsed.changes) return ok;
  const kept = unwrap(
    await db(spaceKey)
      .from("people")
      .update(parsed.changes)
      .eq("id", id.parse(personId))
      .select("id"),
  );
  if (kept.length === 0) return deletedMeanwhile("person");
  refresh();
  return ok;
}

/** Renames the household. The name shows on its pages and in a saved account. */
export async function renameSpace(
  spaceKey: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(z.object({ name: text(80) }), formData);
  if ("failure" in parsed) return parsed.failure;
  // The key in the request is what picks the row; no other space can match.
  unwrap(
    await db(spaceKey)
      .from("spaces")
      .update({ name: parsed.data.name })
      .eq("access_key", spaceKey),
  );
  refresh();
  return ok;
}
