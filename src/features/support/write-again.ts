const AGAIN_MS = 50;
/** Ten seconds in all. */
const MOST_TRIES = 200;

/**
 * Safari sometimes starts a page before it counts it as open. For that moment
 * it refuses to take down an address: "Attempt to use History API from a
 * document that isn't fully active". Next takes down the page's own address
 * while it starts, has no answer to that, and ends in "This page couldn't
 * load" although nothing is wrong. So here the address waits until Safari is
 * ready, and the page goes on.
 *
 * It has to come before Next looks up how to write an address, also when every
 * file is on the phone already. So it runs in `instrumentation-client.ts`.
 */
export function writeAgain(page: Pick<Window, "history" | "setTimeout">) {
  const { history } = page;
  /** What was refused, in order. */
  let waiting: (() => void)[] = [];

  // For one try only: how often, and for how long.
  let refusedAt = 0;
  const note = (what: "refused" | "taken" | "gave up") => {
    if ((what === "refused") === refusedAt > 0) return;
    const now = Math.round(performance.now()) || 1;
    try {
      const run = JSON.parse(localStorage.getItem("try-out") ?? "{}");
      const line =
        what === "refused"
          ? `REFUSED at ${now} ms, ${document.readyState}, ${location.pathname.split("/").pop()}`
          : `${what} ${now - refusedAt} ms later`;
      run.lines = [...(run.lines ?? []), line].slice(-40);
      if (what === "refused") run.refused = (run.refused ?? 0) + 1;
      localStorage.setItem("try-out", JSON.stringify(run));
    } catch {}
    refusedAt = what === "refused" ? now : 0;
  };

  /** Whether all of it was taken down. */
  const write = () => {
    while (waiting.length > 0) {
      try {
        waiting[0]();
      } catch (fault) {
        if (/fully active/.test(`${fault}`)) {
          note("refused");
          return false;
        }
        waiting.shift();
        throw fault;
      }
      waiting.shift();
      note("taken");
    }
    return true;
  };
  const writeLater = (tries: number) =>
    page.setTimeout(() => {
      if (write()) return;
      if (tries < MOST_TRIES) writeLater(tries + 1);
      else {
        waiting = [];
        note("gave up");
      }
    }, AGAIN_MS);

  for (const way of ["pushState", "replaceState"] as const) {
    const plain = history[way].bind(history);
    history[way] = (...what) => {
      const isFirst = waiting.length === 0;
      waiting.push(() => plain(...what));
      if (!write() && isFirst) writeLater(1);
    };
  }
}
