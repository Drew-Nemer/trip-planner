import "server-only";
import { openSpace } from "@/features/spaces/create";
import { type AccountClient, accountClient } from "@/lib/auth";
import { unwrap } from "@/lib/db";
import { firstName, spaceIdFor } from "./first-space";
import { saveSpace } from "./save";

/** Households saved to an account, by key, oldest first. */
async function savedKeys(client: AccountClient): Promise<string[]> {
  const spaces = unwrap(
    await client.from("spaces").select("access_key").order("created_at"),
  );
  return spaces.map((space) => space.access_key);
}

/**
 * The households of someone who has just signed in. When they have none, one
 * is made and saved to their account, with the name Google gives, so nobody
 * has to fill anything in to start. Throws when the saved ones cannot be
 * read, and then makes nothing.
 */
export async function readySpaces(
  client: AccountClient,
  user: { id: string; user_metadata?: unknown },
): Promise<string[]> {
  const saved = await savedKeys(client);
  if (saved.length > 0) return saved;

  const name = firstName(user.user_metadata);
  for (let turn = 0; turn < 3; turn++) {
    const spaceKey = await openSpace(
      {
        id: spaceIdFor(user.id, turn),
        name: name ? `${name}’s trips` : "My trips",
      },
      [name ?? "Me"],
    );
    if (spaceKey) {
      await saveSpace(await accountClient(spaceKey), spaceKey);
      return [spaceKey];
    }
    // Another tab is making it at this moment, so give it time to finish.
    // If nothing turns up, it is one they took off their account earlier.
    for (let look = 0; look < 6; look++) {
      await new Promise((done) => setTimeout(done, 250));
      const made = await savedKeys(client);
      if (made.length > 0) return made;
    }
  }
  return [];
}
