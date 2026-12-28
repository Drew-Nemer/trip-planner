import "server-only";
import { cacheLife, io } from "next/cache";
import { accountClient, signedInEmail } from "@/lib/auth";
import type { SpaceAccount } from "@/lib/database.types";
import { db, env, unwrap } from "@/lib/db";

/**
 * Whether signing in with Google is switched on for this app's Supabase
 * project. Asked of the project itself, so the button appears the moment it
 * is set up there and never leads to a dead end before that.
 */
export async function googleSignInOn(): Promise<boolean> {
  "use cache";
  cacheLife("minutes");
  try {
    const response = await fetch(`${env("SUPABASE_URL")}/auth/v1/settings`, {
      headers: { apikey: env("SUPABASE_PUBLISHABLE_KEY") },
    });
    const settings: { external?: { google?: boolean } } = await response.json();
    return settings.external?.google === true;
  } catch {
    return false;
  }
}

export type Account = {
  email: string;
  /** The spaces saved to the account, oldest first. */
  spaces: { name: string; access_key: string }[];
};

/**
 * The signed-in person and the spaces they can get back into, or null when
 * nobody is signed in. A fault in signing in also reads as "not signed in":
 * the private link is the way in that must always work.
 */
export async function getAccount(): Promise<Account | null> {
  // Who is signed in is decided afresh for each request, never ahead of
  // time. Both waits sit outside the `try` so Next.js can see them.
  await io();
  const client = await accountClient();
  try {
    const email = await signedInEmail(client);
    if (!email) return null;
    const spaces = unwrap(
      await client
        .from("spaces")
        .select("name, access_key")
        .order("created_at"),
    );
    return { email, spaces };
  } catch (fault) {
    console.error(fault);
    return null;
  }
}

/**
 * The accounts a space is saved to, for the household to see, or null when
 * that cannot be read. Never throws, so the household's page always opens.
 */
export async function listSpaceAccounts(
  spaceKey: string,
): Promise<Pick<SpaceAccount, "user_id" | "email">[] | null> {
  try {
    return unwrap(
      await db(spaceKey)
        .from("space_accounts")
        .select("user_id, email")
        .order("created_at"),
    );
  } catch (fault) {
    console.error(fault);
    return null;
  }
}
