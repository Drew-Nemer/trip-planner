import { vi } from "vitest";

/** One request the app made to the database, as it left. */
export type Asked = { did: string; where: URLSearchParams; body: unknown };

/**
 * Stands in for the database's API at the network, so a test sees exactly
 * which rows a save would touch. `answer` gives the rows, or an error.
 */
export function fakeApi(answer: (asked: Asked) => unknown) {
  const asked: Asked[] = [];
  vi.stubEnv("SUPABASE_URL", "http://database.test");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test");
  vi.stubGlobal("fetch", async (input: string | URL, init: RequestInit) => {
    const url = new URL(String(input));
    const one: Asked = {
      did: `${init.method} ${url.pathname.replace("/rest/v1/", "")}`,
      where: url.searchParams,
      body: init.body ? JSON.parse(String(init.body)) : null,
    };
    asked.push(one);
    const rows = answer(one) ?? [];
    if (rows instanceof Error) {
      const { message, code } = rows as Error & { code?: string };
      return Response.json({ message, code }, { status: 400 });
    }
    const wantsOne = new Headers(init.headers)
      .get("Accept")
      ?.includes("vnd.pgrst.object");
    if (!wantsOne || !Array.isArray(rows)) return Response.json(rows);
    // Asked for one row and there is none: an error, like the real one.
    if (rows.length === 0) {
      const none = { message: "0 rows", code: "PGRST116" };
      return Response.json(none, { status: 406 });
    }
    return Response.json(rows[0]);
  });
  return asked;
}
