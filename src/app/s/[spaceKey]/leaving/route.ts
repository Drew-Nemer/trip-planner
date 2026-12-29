import { saveTaps, tapMessage } from "@/features/leaving/save-taps";

/**
 * Where a phone sends the taps it kept at checkout. An address of its own for
 * the same reason as the packing ticks: a tap can wait across a release.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ spaceKey: string }> },
) {
  const { spaceKey } = await params;
  const message = tapMessage.safeParse(await request.json().catch(() => null));
  if (!message.success) {
    return Response.json({ refused: true }, { status: 400 });
  }
  return Response.json(await saveTaps(spaceKey, message.data), {
    headers: { "Cache-Control": "no-store" },
  });
}
