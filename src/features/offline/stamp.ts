/** What the household looks like now, and what the pages of each trip do. */
export type StampAnswer = { stamp: string; trips: Record<string, string> };

/** How long a phone waits for the few letters of a stamp. */
const PATIENCE_MS = 10_000;

/** What the household looks like now, or null when the app doesn't say. */
export async function askStamp(spaceKey: string): Promise<string | null> {
  try {
    const reply = await fetch(`/s/${spaceKey}/stamp`, {
      cache: "no-store",
      priority: "high",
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

/** Nothing on a copy younger than this has moved on by itself. */
const COPY_MS = 60 * 60_000;

/** When what is on screen counts as read. An old copy is due at once. */
export const readAt = (copy: Date | null, now: number) =>
  copy && now - copy.getTime() > COPY_MS ? copy.getTime() : now;

/** What to ask again after, the first time and at most. */
const REST_MS = 10_000;
const MOST_REST_MS = 60_000;

/**
 * How long to leave the app alone once it gave no answer this many times in a
 * row. The phone stops waiting after a while, but the app goes on working on
 * every question, so asking on and on keeps a slow one slow.
 */
export const restAfter = (misses: number) =>
  Math.min(REST_MS * 2 ** (misses - 1), MOST_REST_MS);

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
