import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { Person, Space } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";

/** The space a key opens. An unknown key shows the not-found page. */
export const getSpace = cache(async (spaceKey: string): Promise<Space> => {
  const space = unwrap(
    await db(spaceKey).from("spaces").select("*").maybeSingle(),
  );
  if (!space) notFound();
  return space;
});

export const listPeople = cache(
  async (spaceKey: string): Promise<Person[]> =>
    unwrap(
      await db(spaceKey)
        .from("people")
        .select("*")
        // Two who were added in one go share a time, and must not change places.
        .order("created_at")
        .order("id"),
    ),
);
