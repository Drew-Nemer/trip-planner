import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { addOnce, db, TAKEN, unwrap } from "@/lib/db";
import { figureOf, freshHair } from "./avatar";
import { holdMe } from "./me";
import { getSpace, listPeople } from "./queries";

/**
 * Makes a household with its people and returns its private key, or null
 * when the `id` asked for is already taken. The first of the people is the
 * one making it, so this device is theirs.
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
  const rows = people.map((name) => ({ id: randomUUID(), space_id: id, name }));
  unwrap(await client.from("people").insert(rows));
  await holdMe(id, rows[0]?.id ?? null);
  return spaceKey;
}

/** Adds someone to a household, once under `as`, and returns their id. */
export async function insertPerson(
  spaceKey: string,
  name: string,
  as?: string,
): Promise<string> {
  const [space, people] = await Promise.all([
    getSpace(spaceKey),
    listPeople(spaceKey),
  ]);
  // Two people who look the same can't be told apart until one is changed.
  const hair = freshHair(people.map(({ avatar }) => figureOf(avatar).hair));
  const client = db(spaceKey);
  const added = await addOnce(
    as,
    (id) =>
      client
        .from("people")
        .insert({ id, space_id: space.id, name, avatar: { hair } }),
    (id) =>
      client.from("people").select("id").match({ id, name }).maybeSingle(),
  );
  return added.id;
}
