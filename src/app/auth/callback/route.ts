import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { agreeOnMe } from "@/features/accounts/agree-on-me";
import { readySpaces } from "@/features/accounts/ready-space";
import { saveSpace } from "@/features/accounts/save";
import {
  forReturn,
  LED_TO,
  LOOK_AGAIN_PATH,
  ledTo,
  lookAgain,
  OWN_SPACES,
  PENDING_SPACE,
  readLedTo,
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
 *
 * The code works once, but a phone can ask for this page twice. So a sign-in
 * that worked leaves behind where it led, and one that did not looks again a
 * few times before it says so. Until then the cookies stay as they are: the
 * next look needs them.
 */
export async function GET(request: NextRequest) {
  const search = request.nextUrl.searchParams;
  const jar = await cookies();
  const pending = readPendingSave(jar.get(PENDING_SPACE)?.value);
  const own = readOwnSpaces(jar.get(OWN_SPACES)?.value);
  const back = pending?.back ?? "/";

  const code = search.get("code");
  if (!code) redirect(signInFailedAt(back, "stopped"));
  const before = readLedTo(jar.get(LED_TO)?.value, code);
  if (before) redirect(before);

  const client = await accountClient(pending?.spaceKey);
  const { data, error } = await client.auth.exchangeCodeForSession(code);
  if (error) {
    const next = lookAgain(search);
    if (next) redirect(`${LOOK_AGAIN_PATH}?${next}`);
    console.error(error.message);
    redirect(signInFailedAt(back));
  }

  const place = await (async () => {
    if (pending) {
      await saveSpace(client, pending.spaceKey).catch(console.error);
      return back;
    }
    // Signed in from the start page: straight to their trips, the ones this
    // device started included. Someone new gets a household ready to use and
    // the first-time steps; with several, the start page lists them. If that
    // fails they are still signed in, and the start page says what to do.
    const { keys, made } = await readySpaces(client, data.user, own).catch(
      (fault) => {
        console.error(fault);
        return { keys: [], made: false };
      },
    );
    await agreeOnMe(client);
    if (keys.length !== 1) return "/";
    return made ? routes.welcome(keys[0]) : routes.space(keys[0]);
  })();

  jar.delete({ name: PENDING_SPACE, path: SIGN_IN_PATH });
  jar.delete({ name: OWN_SPACES, path: SIGN_IN_PATH });
  jar.set(LED_TO, ledTo(code, place), forReturn(60));
  redirect(place);
}
