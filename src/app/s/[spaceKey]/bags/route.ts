import { bagMessage, saveBags } from "@/features/packing/save-bags";

/**
 * Where a phone sends the bags that were picked for things on it. An address
 * of its own for the same reason as the packing ticks: it can wait across a
 * release.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ spaceKey: string }> },
) {
  const { spaceKey } = await params;
  const message = bagMessage.safeParse(await request.json().catch(() => null));
  if (!message.success) {
    return Response.json({ refused: true }, { status: 400 });
  }
  return Response.json(await saveBags(spaceKey, message.data), {
    headers: { "Cache-Control": "no-store" },
  });
}
