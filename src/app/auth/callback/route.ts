import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { agreeOnMe } from "@/features/accounts/agree-on-me";
import { readySpaces } from "@/features/accounts/ready-space";
import { saveSpace } from "@/features/accounts/save";
import {
  OWN_SPACES,
  PENDING_SPACE,
  readOwnSpaces,
  readPendingSave,
  SIGN_IN_PATH,
  signInFailedAt,
} from "@/features/accounts/sign-in";
import { accountClient } from "@/lib/auth";
import { routes } from "@/lib/routes";

/**
 * Where Google sends people back to. Trades the one-time code for a session,
 * saves the space they came from to their account, and takes them back to
 * the page they started on. Whatever goes wrong, they land there too, with
 * their private link working as before.
 */
export async function GET(request: NextRequest) {
  const jar = await cookies();
  const pending = readPendingSave(jar.get(PENDING_SPACE)?.value);
  jar.delete({ name: PENDING_SPACE, path: SIGN_IN_PATH });
  const own = readOwnSpaces(jar.get(OWN_SPACES)?.value);
  jar.delete({ name: OWN_SPACES, path: SIGN_IN_PATH });
  const back = pending?.back ?? "/";

  const code = request.nextUrl.searchParams.get("code");
  if (!code) redirect(signInFailedAt(back));

  const client = await accountClient(pending?.spaceKey);
  const { data, error } = await client.auth.exchangeCodeForSession(code);
  if (error) {
    console.error(error.message);
    redirect(signInFailedAt(back));
  }

  if (pending) {
    await saveSpace(client, pending.spaceKey).catch(console.error);
    redirect(back);
  }

  // Signed in from the start page: straight to their trips, the ones this
  // device started included. Someone new gets a household ready to use and
  // the first-time steps; with several, the start page lists them. If that fails they are still signed in, and the
  // start page says what to do.
  const { keys, made } = await readySpaces(client, data.user, own).catch(
    (fault) => {
      console.error(fault);
      return { keys: [], made: false };
    },
  );
  await agreeOnMe(client);
  if (keys.length !== 1) redirect("/");
  redirect(made ? routes.welcome(keys[0]) : routes.space(keys[0]));
}
