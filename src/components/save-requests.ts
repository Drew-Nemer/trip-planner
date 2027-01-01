import { checkConnection, isConnected } from "./connection";

/** There was no signal to send it with. */
export class NoSignal extends Error {}
/** It was sent, and then the signal went. It may have arrived. */
export class NoAnswer extends Error {}

/** How often a save that takes long is checked on. */
const CHECK_MS = 6000;
/** A photo on its way can fill a slow line, so one missed answer means little. */
const MOST_MISSED = 3;

/**
 * Calls `isSilent` once the server has missed three checks in a row, which
 * takes about half a minute. Gives back what stops looking.
 */
export function watchLine(isSilent: () => void): () => void {
  let missed = 0;
  let isOver = false;
  let timer = setTimeout(check, CHECK_MS);
  async function check() {
    const askedAt = Date.now();
    missed = (await checkConnection()) ? 0 : missed + 1;
    if (isOver) return;
    if (missed === MOST_MISSED) return isSilent();
    // On a slow line it was waited for so long that no pause is needed.
    const wasLong = missed > 0 && Date.now() - askedAt > CHECK_MS;
    timer = setTimeout(check, wasLong ? 0 : CHECK_MS);
  }
  return () => {
    isOver = true;
    clearTimeout(timer);
  };
}

/** What Next puts on every call of a server action. */
const ACTION = "next-action";
/** Nothing here works this long on an answer, so it isn't coming any more. */
const LONGEST_MS = 90_000;
/** A photo on a slow line takes minutes. */
const LONGEST_WITH_FILE_MS = 5 * 60_000;

/** What lets go of each save that is on its way. */
const onTheirWay = new Set<() => void>();

/**
 * Lets go of the saves on their way, once somebody was told that they may not
 * be saved. Next sends one at a time and waits for its answer as long as the
 * browser does, which can be minutes. Until then no later save would leave the
 * phone, and the panel it came from would stay grey.
 */
export function letGoOfSaves() {
  for (const letGo of onTheirWay) letGo();
}

const hasFile = (body: unknown) =>
  body instanceof FormData &&
  [...body.values()].some((value) => value instanceof Blob);

/**
 * Has every save let go of when no answer comes. Next has no way to stop one,
 * so this stands before the browser's own `fetch`, for saves only.
 */
export function watchSaves() {
  const plainFetch = window.fetch.bind(window);

  async function send(...[input, init]: Parameters<typeof fetch>) {
    // It stood in line behind one that got no answer.
    if (!isConnected() && !(await checkConnection())) throw new NoSignal();
    const given = new AbortController();
    const letGo = () => given.abort(new NoAnswer());
    const isLarge = hasFile(init?.body);
    const timer = setTimeout(
      letGo,
      isLarge ? LONGEST_WITH_FILE_MS : LONGEST_MS,
    );
    // A photo can fill the line so that nothing else gets an answer.
    if (!isLarge) onTheirWay.add(letGo);
    try {
      return await plainFetch(input, { ...init, signal: given.signal });
    } catch (error) {
      // Older browsers say in their own words that it was let go of.
      throw given.signal.aborted ? given.signal.reason : error;
    } finally {
      clearTimeout(timer);
      onTheirWay.delete(letGo);
    }
  }

  window.fetch = (input, init) =>
    new Headers(init?.headers).has(ACTION)
      ? send(input, init)
      : plainFetch(input, init);
}
