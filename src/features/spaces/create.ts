import "server-only";
import { randomBytes } from "node:crypto";
import { db, unwrap } from "@/lib/db";

/** What Postgres answers when a row with that id is already there. */
const TAKEN = "23505";

/**
 * Makes a household with its people and returns its private key, or null
 * when the `id` asked for is already taken.
 */
export async function openSpace(
  space: { id?: string; name: string },
  people: string[],
): Promise<string | null> {
  // The key is the only thing that opens this space, so it is long and random.
  const spaceKey = randomBytes(24).toString("base64url");
  const client = db(spaceKey);
  const made = await client
    .from("spaces")
    .insert({ ...space, access_key: spaceKey })
    .select("id")
    .single();
  if (made.error?.code === TAKEN) return null;
  const { id } = unwrap(made);
  unwrap(
    await client
      .from("people")
      .insert(people.map((name) => ({ space_id: id, name }))),
  );
  return spaceKey;
}
