import { connection } from "next/server";
import { db } from "@/lib/db";

/** No household can have this key: real ones are at least 32 characters. */
const NO_HOUSEHOLD = "keep-alive";

/** The tables asked, one small request each. */
const TABLES = ["spaces", "trips", "people"] as const;

/**
 * Keeps the database awake. Supabase pauses a free project after a week
 * with too little use, which would leave every private link dead until
 * someone resumed it by hand. A few requests a day are enough, so this is
 * called on a schedule (see `vercel.json` and the keep-alive workflow).
 *
 * It carries no household key, so row level security hides every row: the
 * database does the work of answering, and nothing private is read. The
 * answer says only whether the database replied, which also makes this the
 * address to check when asking "is the app up?".
 */
export async function GET() {
  // Never answered from the build or a cache: the point is the live request.
  await connection();
  const client = db(NO_HOUSEHOLD);
  let ok = true;
  for (const table of TABLES) {
    const { error } = await client
      .from(table)
      .select("id", { count: "exact", head: true });
    if (error) ok = false;
  }
  return Response.json(
    { ok },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
