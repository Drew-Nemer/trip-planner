export type StampAnswer = { stamp: string };

/** Everything in a household's file but the moment the file was made. */
export function stampedPart(household: unknown): string {
  return JSON.stringify(household, (name, value) =>
    name === "exported_at" ? undefined : value,
  );
}

/** How long a phone waits for the few letters of a stamp. */
const PATIENCE_MS = 10_000;

/** What the household looks like now, or null when the app doesn't say. */
export async function askStamp(spaceKey: string): Promise<string | null> {
  try {
    const reply = await fetch(`/s/${spaceKey}/stamp`, {
      cache: "no-store",
      signal: AbortSignal.timeout(PATIENCE_MS),
    });
    if (!reply.ok) return null;
    const { stamp } = (await reply.json()) as StampAnswer;
    return stamp;
  } catch {
    return null;
  }
}

/** How often the page is read again when the app can't say what changed. */
const UNKNOWN_MS = 60_000;
/** The weather and the travel times change without anybody touching a plan. */
const OLD_MS = 5 * 60_000;

/** Whether what is on screen has to be read again. */
export function isBehind(
  screen: { stamp: string | null; at: number },
  stamp: string | null,
  now: number,
): boolean {
  const age = now - screen.at;
  if (stamp === null || screen.stamp === null) return age >= UNKNOWN_MS;
  return stamp !== screen.stamp || age >= OLD_MS;
}
