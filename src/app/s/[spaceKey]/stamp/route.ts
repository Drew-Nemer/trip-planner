import { readStamps } from "@/features/offline/read-stamp";

/** A few letters that change when anything in the household does. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ spaceKey: string }> },
) {
  const { spaceKey } = await params;
  return Response.json(await readStamps(spaceKey), {
    headers: { "Cache-Control": "no-store" },
  });
}
