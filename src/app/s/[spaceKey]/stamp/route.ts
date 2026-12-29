import { readStamp } from "@/features/offline/read-stamp";
import type { StampAnswer } from "@/features/offline/stamp";

/** A few letters that change when anything in the household does. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ spaceKey: string }> },
) {
  const { spaceKey } = await params;
  const answer: StampAnswer = { stamp: await readStamp(spaceKey) };
  return Response.json(answer, { headers: { "Cache-Control": "no-store" } });
}
