import { z } from "zod";
import { findRoads } from "@/features/map/find-roads";

const keys = z.array(z.string().max(60)).max(500);
/** A page from before this update does not say what it wants. */
const message = z.object({ without: keys, wanted: keys.default([]) });

/**
 * Where the map asks for the shapes of its roads. They are looked up one
 * after the other, so it takes seconds. That is why it is an address of its
 * own: server actions wait for each other, and a plan someone saves in the
 * meantime must not wait for a map.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ spaceKey: string; tripId: string }> },
) {
  const { spaceKey, tripId } = await params;
  const asked = message.safeParse(await request.json().catch(() => null));
  if (!asked.success) return new Response(null, { status: 400 });
  return Response.json(await findRoads(spaceKey, tripId, asked.data), {
    headers: { "Cache-Control": "no-store" },
  });
}
