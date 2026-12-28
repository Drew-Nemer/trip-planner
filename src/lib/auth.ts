import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { env } from "./db";
import { sessionCookies } from "./session-cookies";

/**
 * A database client that carries the signed-in person's session, which lives
 * in cookies. Signing in opens nothing by itself: an account only remembers
 * which spaces its owner has opened with their private link. Pass a space's
 * key as well to act as both at once, which saving a space to an account
 * needs.
 *
 * A session can only be renewed where cookies can be written: a Server
 * Function, a Route Handler, or the proxy that runs before the start page.
 */
export async function accountClient(spaceKey?: string) {
  const jar = await cookies();
  return createServerClient<Database>(
    env("SUPABASE_URL"),
    env("SUPABASE_PUBLISHABLE_KEY"),
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll(renewed) {
          try {
            for (const { name, value, options } of renewed) {
              jar.set(name, value, options);
            }
          } catch {
            // A page is rendering, and pages cannot write cookies. The
            // proxy renews the session for the page that reads it.
          }
        },
      },
      cookieOptions: sessionCookies,
      global: { headers: spaceKey ? { "x-space-key": spaceKey } : {} },
    },
  );
}

export type AccountClient = Awaited<ReturnType<typeof accountClient>>;

/**
 * The signed-in person's id and email, and what Google says of them, or null when
 * nobody is signed in. The profile is for filling a name in, never for
 * deciding what someone may do.
 */
export async function signedInPerson(
  client: AccountClient,
): Promise<{ id: string; email: string; profile: unknown } | null> {
  const { data } = await client.auth.getClaims();
  const email = data?.claims.email;
  if (!data || typeof email !== "string") return null;
  return { id: data.claims.sub, email, profile: data.claims.user_metadata };
}

/** The signed-in person's email, or null when nobody is signed in. */
export async function signedInEmail(
  client: AccountClient,
): Promise<string | null> {
  return (await signedInPerson(client))?.email ?? null;
}
