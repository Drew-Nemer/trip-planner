import { nameMessage, saveNames } from "@/features/packing/save-names";

/**
 * Where a phone sends the names that were typed for things on it. An address
 * of its own for the same reason as the packing ticks: it can wait across a
 * release.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ spaceKey: string }> },
) {
  const { spaceKey } = await params;
  const message = nameMessage.safeParse(await request.json().catch(() => null));
  if (!message.success) {
    return Response.json({ refused: true }, { status: 400 });
  }
  return Response.json(await saveNames(spaceKey, message.data), {
    headers: { "Cache-Control": "no-store" },
  });
}
