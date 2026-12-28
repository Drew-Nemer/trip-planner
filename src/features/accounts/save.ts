import "server-only";
import { getSpace } from "@/features/spaces/queries";
import { type AccountClient, accountClient, signedInEmail } from "@/lib/auth";
import { unwrap } from "@/lib/db";
import { agreeOnMe } from "./agree-on-me";

/**
 * Saves a space to the signed-in account. The client must carry both the
 * session and the space's key; the database refuses anything less. Saving
 * the same space twice changes nothing.
 */
export async function saveSpace(client: AccountClient, spaceKey: string) {
  const space = await getSpace(spaceKey);
  unwrap(
    await client
      .from("space_accounts")
      .upsert(
        { space_id: space.id },
        { onConflict: "space_id,user_id", ignoreDuplicates: true },
      ),
  );
  await agreeOnMe(client);
}

/**
 * Saves a space for whoever is signed in, if anyone is. For moments when
 * saving is a courtesy, such as right after a space is made: it never fails
 * the work it follows.
 */
export async function saveSpaceIfSignedIn(spaceKey: string) {
  try {
    const client = await accountClient(spaceKey);
    if (await signedInEmail(client)) await saveSpace(client, spaceKey);
  } catch (fault) {
    console.error(fault);
  }
}
