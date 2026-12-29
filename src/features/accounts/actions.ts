"use server";

import { refresh } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { holdMe } from "@/features/spaces/me";
import { getSpace, listPeople } from "@/features/spaces/queries";
import {
  type AccountClient,
  accountClient,
  signedInEmail,
  signedInPerson,
} from "@/lib/auth";
import { db, unwrap } from "@/lib/db";
import { id } from "@/lib/forms";
import { tellAccount } from "./agree-on-me";
import { saveSpace } from "./save";
import {
  forReturn,
  OWN_SPACES,
  ownSpaces,
  PENDING_SPACE,
  pendingSave,
  SIGN_IN_PATH,
} from "./sign-in";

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

/**
 * Keeps what the return page needs once Google sends the person back. Only
 * the newest sign-in counts, so what one before it left behind goes.
 */
async function rememberWhileAway(name: string, value: string) {
  const jar = await cookies();
  for (const old of [PENDING_SPACE, OWN_SPACES]) {
    if (old !== name) jar.delete({ name: old, path: SIGN_IN_PATH });
  }
  jar.set(name, value, forReturn(10 * 60));
}

/**
 * Signs in from the start page, to get back to trips saved earlier. `own`
 * are the households this device started without an account, for someone who
 * has none saved yet.
 */
export async function continueWithGoogle(own?: unknown) {
  await rememberWhileAway(OWN_SPACES, ownSpaces(own));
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
  await rememberWhileAway(PENDING_SPACE, pendingSave(spaceKey, backTo));
  await goToGoogle(client);
}

/**
 * "This is me": keeps who uses this device in a household, and on their
 * Google account too when they are signed in, so their next device knows.
 * Null when it is nobody in particular.
 */
export async function setMe(spaceKey: string, personId: string | null) {
  const [space, people] = await Promise.all([
    getSpace(spaceKey),
    listPeople(spaceKey),
  ]);
  if (personId !== null && !people.some((person) => person.id === personId)) {
    throw new Error("Nobody here goes by that id");
  }
  await holdMe(space.id, personId);
  try {
    const client = await accountClient(spaceKey);
    const account = await signedInPerson(client);
    if (account) await tellAccount(client, account.id, space.id, personId);
  } catch (fault) {
    console.error(fault);
  }
  refresh();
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

/**
 * Signs out on this device only. Saved spaces stay saved. The page itself
 * clears what the device kept, and then opens the start page afresh.
 */
export async function signOut() {
  const client = await accountClient();
  await client.auth.signOut({ scope: "local" });
}
