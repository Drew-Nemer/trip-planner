import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { readySpaces } from "@/features/accounts/ready-space";
import { saveSpace } from "@/features/accounts/save";
import {
  PENDING_SPACE,
  SIGN_IN_FAILED,
  SIGN_IN_PATH,
} from "@/features/accounts/sign-in";
import { accountClient } from "@/lib/auth";
import { routes, spaceKeyIn } from "@/lib/routes";

/**
 * Where Google sends people back to. Trades the one-time code for a session,
 * saves the space they came from to their account, and takes them to their
 * trips. Whatever goes wrong, they land back where they started with their
 * private link working as before.
 */
export async function GET(request: NextRequest) {
  const jar = await cookies();
  const spaceKey = spaceKeyIn(jar.get(PENDING_SPACE)?.value ?? "");
  jar.delete({ name: PENDING_SPACE, path: SIGN_IN_PATH });
  const back = spaceKey ? routes.space(spaceKey) : "/";

  const code = request.nextUrl.searchParams.get("code");
  if (!code) redirect(`${back}?${SIGN_IN_FAILED}=failed`);

  const client = await accountClient(spaceKey ?? undefined);
  const { data, error } = await client.auth.exchangeCodeForSession(code);
  if (error) {
    console.error(error.message);
    redirect(`${back}?${SIGN_IN_FAILED}=failed`);
  }

  if (spaceKey) {
    await saveSpace(client, spaceKey).catch(console.error);
    redirect(back);
  }

  // Signed in from the start page: straight to their trips. Someone new gets
  // a household ready to use; with several, the start page lists them. If
  // that fails they are still signed in, and the start page says what to do.
  const spaces = await readySpaces(client, data.user).catch((fault) => {
    console.error(fault);
    return [];
  });
  redirect(spaces.length === 1 ? routes.space(spaces[0]) : "/");
}
