import { unstable_rethrow } from "next/navigation";
import { dropTyped, keepTyped, readTyped } from "./kept-typing";
import { gaveUpSince } from "./save-failed";

/** Something new that was sent, and the id it is saved under. */
type Sent = { id: string; says: string; at: number };
/** After this, the same words are meant as something new. */
const LASTS_MS = 60 * 60 * 1000;
/** As much as anybody sends before looking whether it arrived. */
const MOST = 300;

const nameFor = (tripId: string) => `unanswered-${tripId}`;

function unanswered(tripId: string): Sent[] {
  try {
    const kept: Sent[] = JSON.parse(readTyped(nameFor(tripId))?.text ?? "[]");
    return kept.filter(({ at }) => Date.now() - at < LASTS_MS);
  } catch {
    return [];
  }
}

function keep(tripId: string, sent: Sent[]) {
  if (sent.length === 0) return dropTyped(nameFor(tripId));
  keepTyped(nameFor(tripId), JSON.stringify(sent.slice(-MOST)));
}

/**
 * Saves new things under ids made on this phone, so that the same thing sent
 * twice stays one. When the signal goes, a save that arrived looks just like
 * one that never did, and whoever tries again would have it twice. So what
 * got no answer keeps its id here, and gets it again when it is sent again.
 *
 *     await sendOnce(tripId, [plan], ([as]) => addPlan(key, tripId, plan, as));
 */
export async function sendOnce<Result>(
  tripId: string,
  things: unknown[],
  save: (ids: string[]) => Promise<Result>,
): Promise<Result> {
  const others = unanswered(tripId);
  const sent = things.map((thing): Sent => {
    const says = JSON.stringify(thing);
    const at = others.findIndex((one) => one.says === says);
    return at < 0
      ? { id: crypto.randomUUID(), says, at: Date.now() }
      : others.splice(at, 1)[0];
  });
  keep(tripId, [...others, ...sent]);
  const ids = sent.map(({ id }) => id);
  const at = Date.now();
  const answered = () => {
    // Too late: they were told to look, and may be sending it again.
    if (gaveUpSince(at)) return;
    keep(
      tripId,
      unanswered(tripId).filter(({ id }) => !ids.includes(id)),
    );
  };
  try {
    const did = await save(ids);
    answered();
    return did;
  } catch (failure) {
    if (isMove(failure)) answered();
    throw failure;
  }
}

/** Some saves finish by moving to another page, which comes as an error. */
function isMove(failure: unknown): boolean {
  try {
    unstable_rethrow(failure);
    return false;
  } catch {
    return true;
  }
}
