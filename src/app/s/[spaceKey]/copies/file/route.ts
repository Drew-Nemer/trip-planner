import { getSpace } from "@/features/spaces/queries";
import { db, unwrap } from "@/lib/db";

/** Everything in the household as one file, to keep somewhere else. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ spaceKey: string }> },
) {
  const { spaceKey } = await params;
  await getSpace(spaceKey);
  const copy = unwrap(await db(spaceKey).rpc("export_space"));
  const day = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(copy), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="trips-${day}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
