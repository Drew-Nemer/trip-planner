/** How long the page may take to come in. */
const PATIENCE_MS = 10_000;

/**
 * Whether the page would come out whole now. Reading it again and seeing
 * can't tell: when the page fails, it leaves the gray outline up for a good
 * ten seconds. A page that fails halfway has already answered "OK", so its
 * text decides.
 */
export async function wouldLoad(): Promise<boolean> {
  try {
    const reply = await fetch(location.href, {
      cache: "no-store",
      headers: { Accept: "text/html" },
      signal: AbortSignal.timeout(PATIENCE_MS),
    });
    return reply.ok && !/:E\{\\"digest\\":\\"\d/.test(await reply.text());
  } catch {
    return false;
  }
}
