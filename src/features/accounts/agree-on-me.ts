import "server-only";
import { heldMe, holdMe } from "@/features/spaces/me";
import { type AccountClient, signedInPerson } from "@/lib/auth";
import { unwrap } from "@/lib/db";

/**
 * Makes this device and the signed-in account agree on who the person is in
 * each household saved to the account. The account is believed first, since
 * it is one person's and a device can be shared. When it does not know yet,
 * it learns what was picked on this device.
 *
 * Knowing this is a comfort, so a fault here never stops a sign-in.
 */
export async function agreeOnMe(client: AccountClient) {
  try {
    const account = await signedInPerson(client);
    if (!account) return;
    const rows = unwrap(
      await client
        .from("space_accounts")
        .select("space_id, person_id")
        .eq("user_id", account.id),
    );
    for (const { space_id, person_id } of rows) {
      if (person_id) {
        await holdMe(space_id, person_id);
        continue;
      }
      const held = await heldMe(space_id);
      if (held) await tellAccount(client, account.id, space_id, held);
    }
  } catch (fault) {
    console.error(fault);
  }
}

/** Keeps on the account who its owner is in one household. */
export async function tellAccount(
  client: AccountClient,
  userId: string,
  spaceId: string,
  personId: string | null,
) {
  unwrap(
    await client
      .from("space_accounts")
      .update({ person_id: personId })
      .eq("user_id", userId)
      .eq("space_id", spaceId),
  );
}
