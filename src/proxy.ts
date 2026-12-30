import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { sessionCookies } from "@/lib/session-cookies";

/**
 * Keeps a signed-in session fresh for the start page, the one page that
 * reads it while rendering. Pages cannot write cookies, so a renewed session
 * has to be stored here, before the page runs.
 *
 * It never runs for a household's own pages (see `matcher`), and any fault
 * lets the request through untouched: signing in is a convenience, and must
 * never stand between someone and their private link.
 */
export async function proxy(request: NextRequest) {
  const signedIn = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-"));
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!signedIn || !url || !key) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  try {
    const client = createServerClient(url, key, {
      cookieOptions: sessionCookies,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(renewed, headers) {
          for (const { name, value } of renewed) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of renewed) {
            response.cookies.set(name, value, options);
          }
          // Stops a cache in between from handing one person's session
          // to the next.
          for (const [name, value] of Object.entries(headers)) {
            response.headers.set(name, value);
          }
        },
      },
    });
    // Renews the session when it is about to run out.
    await client.auth.getClaims();
  } catch (fault) {
    console.error(fault);
    return NextResponse.next({ request });
  }
  return response;
}

export const config = { matcher: ["/"] };
