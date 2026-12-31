import { unstable_rethrow } from "next/navigation";
import { dropTyped, keepTyped, nameOf, readTyped } from "./kept-typing";
import { gaveUpSince } from "./save-failed";

/** Something new that was sent, and the id it is saved under. */
type Sent = { id: string; says: string; at: number };
/** After this, the same words are meant as something new. */
const LASTS_MS = 60 * 60 * 1000;
/** As much as anybody sends before looking whether it arrived. */
const MOST = 300;

const nameFor = (tripId: string) => `unanswered-${tripId}`;

/**
 * The same, for as long as this page is open. An iPhone writes its storage a
 * moment later, and forgets it when it stops the app's network just then. A
 * private window may store nothing at all.
 */
const inMemory = new Map<string, Sent[]>();

function stored(tripId: string): Sent[] {
  try {
    return JSON.parse(readTyped(nameFor(tripId))?.text ?? "[]");
  } catch {
    return [];
  }
}

function unanswered(tripId: string): Sent[] {
  const here = inMemory.get(nameOf(nameFor(tripId))) ?? [];
  const isHere = new Set(here.map(({ id }) => id));
  return [...stored(tripId).filter(({ id }) => !isHere.has(id)), ...here]
    .filter(({ at }) => Date.now() - at < LASTS_MS)
    .sort((one, other) => one.at - other.at);
}

function keep(tripId: string, sent: Sent[]) {
  inMemory.set(nameOf(nameFor(tripId)), sent.slice(-MOST));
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
