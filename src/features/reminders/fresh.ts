import "server-only";
import { type Composed, composeReminders } from "./compose";
import { listPhones, zoneOnPhone } from "./phones";
import { readTripFacts } from "./trip-facts";

/** A reminder that is late is worse than one with this morning's words. */
const PATIENCE_MS = 4000;
/** A plan that has moved further than this gets its own reminder in time. */
const TOO_EARLY_MS = 5 * 60_000;

/** What to say to one person now, or null when there is nothing to say. */
export type Fresh = (
  about: { activity: string; kind: string },
  who: string | null,
) => Pick<Composed, "title" | "body" | "path"> | null;

/**
 * Looks at a trip again at the moment something is due. What is packed and
 * which look is on change without the plans changing, so the words that were
 * written down can be out of date by now. Null when the trip couldn't be read
 * in time, and then those words are still good enough.
 */
export async function lookAgain(
  spaceKey: string,
  tripId: string,
): Promise<Fresh | null> {
  const read = async () => {
    const phones = await listPhones(spaceKey);
    return readTripFacts(spaceKey, tripId, zoneOnPhone(phones));
  };
  const tooLong = new Promise<null>((resolve) =>
    setTimeout(resolve, PATIENCE_MS, null),
  );
  const facts = await Promise.race([read(), tooLong]).catch((error) => {
    console.error("Reminders are sent as they were written", error);
    return null;
  });
  if (!facts) return null;
  return ({ activity, kind }, who) =>
    composeReminders(facts, who).find(
      (one) =>
        one.activity_id === activity &&
        one.kind === kind &&
        one.send_at.getTime() - Date.now() < TOO_EARLY_MS,
    ) ?? null;
}
