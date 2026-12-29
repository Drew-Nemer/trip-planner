import { saveTicks, tickMessage } from "@/features/offline/save-ticks";
import type { TickAnswer } from "@/features/offline/ticks";

/**
 * Where a phone sends the packing ticks it kept. An address of its own rather
 * than a server action, because an action's address changes with each release
 * and a tick can wait on a phone across one.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ spaceKey: string }> },
) {
  const { spaceKey } = await params;
  const message = tickMessage.safeParse(await request.json().catch(() => null));
  if (!message.success) {
    return Response.json({ refused: true }, { status: 400 });
  }
  const answer: TickAnswer = { ahead: await saveTicks(spaceKey, message.data) };
  return Response.json(answer, { headers: { "Cache-Control": "no-store" } });
}
