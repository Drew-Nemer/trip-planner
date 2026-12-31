import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { GONE } from "./gone";

export function env(name: "SUPABASE_URL" | "SUPABASE_PUBLISHABLE_KEY"): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

/**
 * A database client scoped to one space. The space key travels as a request
 * header and row level security does the scoping, so a query made through
 * this client can only ever see or change that space's rows.
 */
export function db(spaceKey: string) {
  return createClient<Database>(
    env("SUPABASE_URL"),
    env("SUPABASE_PUBLISHABLE_KEY"),
    {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { "x-space-key": spaceKey } },
    },
  );
}

/** The code of the error when a new row's id is there already. */
export const TAKEN = "23505";
/** The code of the error when one row was asked for and there is none. */
const NO_ROW = "PGRST116";

/** Returns a query's rows, or throws its error so a failed read never renders as "nothing here". */
export function unwrap<T>(result: {
  data: T | null;
  error: { message: string } | null;
}): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

type Answer = {
  data: unknown;
  error: { message: string; code?: string } | null;
};

/**
 * Adds something new once, however often it is sent, and returns its id. `as`
 * is the id its phone made for it (see `sendOnce`). When that is taken, `find`
 * looks whether the row there still says what was sent: one that was changed
 * since is something else by now, so this comes beside it.
 */
export async function addOnce(
  as: string | null | undefined,
  insert: (id: string) => PromiseLike<Answer>,
  find: (id: string) => PromiseLike<Answer>,
): Promise<{ id: string; isAgain: boolean }> {
  const first = as ?? crypto.randomUUID();
  const made = await insert(first);
  if (!as || made.error?.code !== TAKEN) {
    unwrap(made);
    return { id: first, isAgain: false };
  }
  if (unwrap(await find(as))) return { id: as, isAgain: true };
  const second = crypto.randomUUID();
  unwrap(await insert(second));
  return { id: second, isAgain: false };
}

/**
 * Like `unwrap`, for what only goes beside her plans, such as photos. When it
 * can't be read the page comes without it, instead of not at all. Never for
 * trips, plans, people or things to pack: "nothing here" would be a lie.
 */
export function unwrapOrNone<T>(
  result: { data: T[] | null; error: { message: string } | null },
  what: string,
): T[] {
  if (!result.error) return result.data ?? [];
  // Next.js gives up reads that are still open once it has the page's frame
  // ready. The page asks again, so there is nothing to report.
  if (!result.error.message.includes("During prerendering")) {
    console.error(`${what} could not be read:`, result.error.message);
  }
  return [];
}

/**
 * Like `unwrap`, for a query that must return exactly one row. A change to one
 * row goes through here with `.select("id").single()`: without that, a change
 * to something the other phone deleted finds no row and looks saved.
 */
export function unwrapRow<T>(result: {
  data: T;
  error: { message: string; code?: string } | null;
}): NonNullable<T> {
  if (result.error) {
    throw Object.assign(
      new Error(result.error.message),
      result.error.code === NO_ROW && { digest: GONE },
    );
  }
  if (result.data === null || result.data === undefined) {
    throw new Error("Expected one row");
  }
  return result.data;
}
