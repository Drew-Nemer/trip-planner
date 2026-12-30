import { stepsMessage } from "@/features/testers/message";
import { recordingHere, recordSteps } from "@/features/testers/recording";
import type { StepsAnswer } from "@/features/testers/steps";

type Context = { params: Promise<{ spaceKey: string }> };

const answer = (on: boolean) =>
  Response.json({ on } satisfies StepsAnswer, {
    headers: { "Cache-Control": "no-store" },
  });

/** Whether this phone's person is a tester of the app who has it on. */
export async function GET(_request: Request, { params }: Context) {
  const { spaceKey } = await params;
  return answer((await recordingHere(spaceKey))?.is_on ?? false);
}

/**
 * Where a tester's phone sends its steps. An address of its own, because an
 * action would have the page drawn again.
 */
export async function POST(request: Request, { params }: Context) {
  const { spaceKey } = await params;
  const message = stepsMessage.safeParse(
    await request.json().catch(() => null),
  );
  if (!message.success) {
    return Response.json({ refused: true }, { status: 400 });
  }
  return answer(await recordSteps(spaceKey, message.data.steps));
}
