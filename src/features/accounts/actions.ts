"use server";

import { refresh } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { type AccountClient, accountClient, signedInEmail } from "@/lib/auth";
import { db, unwrap } from "@/lib/db";
import { id } from "@/lib/forms";
import { saveSpace } from "./save";
import { PENDING_SPACE, pendingSave, SIGN_IN_PATH } from "./sign-in";

/** Where Google sends the person back to: this app, at the address in use. */
async function returnAddress(): Promise<string> {
  const sent = await headers();
  const origin =
    sent.get("origin") ??
    `${sent.get("x-forwarded-proto") ?? "https"}://${sent.get("host")}`;
  return origin + SIGN_IN_PATH;
}

async function goToGoogle(client: AccountClient): Promise<never> {
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: await returnAddress() },
  });
  if (error) throw new Error(error.message);
  redirect(data.url);
}

/** Signs in from the start page, to get back to trips saved earlier. */
export async function continueWithGoogle() {
  await goToGoogle(await accountClient());
}

/**
 * Saves the open space to the person's Google account, signing them in on
 * the way if need be. The space is remembered in a cookie meanwhile, so its
 * key is never part of an address sent to Google or Supabase. `backTo` is
 * the page of the space to land on afterwards, when it is not its own page.
 */
export async function saveSpaceToAccount(spaceKey: string, backTo?: unknown) {
  const client = await accountClient(spaceKey);
  if (await signedInEmail(client)) {
    await saveSpace(client, spaceKey);
    refresh();
    return;
  }
  (await cookies()).set(PENDING_SPACE, pendingSave(spaceKey, backTo), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: SIGN_IN_PATH,
    maxAge: 10 * 60,
  });
  await goToGoogle(client);
}

/** Takes an account off a space. The private link keeps working for all. */
export async function removeAccount(spaceKey: string, userId: string) {
  unwrap(
    await db(spaceKey)
      .from("space_accounts")
      .delete()
      .eq("user_id", id.parse(userId)),
  );
  refresh();
}

/** Signs out on this device only. Saved spaces stay saved. */
export async function signOut() {
  const client = await accountClient();
  await client.auth.signOut({ scope: "local" });
  redirect("/");
}
