/**
 * Safari sometimes starts a page before it counts it as open. For that moment
 * it refuses to take down an address: "Attempt to use History API from a
 * document that isn't fully active". Next takes down the page's own address
 * while it starts, has no answer to that, and ends in "This page couldn't
 * load" although nothing is wrong. So here the address waits until Safari is
 * ready, and the page goes on.
 *
 * It runs on every page before the app does, and is sent as text (see
 * `WHOLE_PAGE`), so it can't use anything from outside.
 */
export function writeAgain(page: Pick<Window, "history" | "setTimeout">) {
  const AGAIN_MS = 50;
  const MOST_TRIES = 200;
  const { history } = page;
  /** What was refused, in order. */
  let waiting: (() => void)[] = [];

  let refused = false;
  // For one run only: what the browser says at that moment.
  const note = (what: string) => {
    if (what === "refused" && refused) return;
    refused = true;
    try {
      const all = page as unknown as Window & typeof globalThis;
      const { document, performance, localStorage, navigation } =
        all as unknown as Record<string, any>;
      const line = [
        what,
        Math.round(performance.now()),
        document.readyState,
        document.visibilityState,
        `own-window:${document.defaultView === all}`,
        `own-history:${all.history === history}`,
        `state:${!!history.state}`,
        navigation?.activation?.navigationType,
        `entry:${!!navigation?.currentEntry}`,
        `load:${Math.round(performance.timing.loadEventEnd - performance.timing.navigationStart)}`,
      ].join(" ");
      const kept = localStorage.getItem("refused");
      localStorage.setItem("refused", kept ? `${kept} | ${line}` : line);
    } catch (fault) {
      console.error(`note ${fault}`);
    }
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
      if (refused) note("taken");
      refused = false;
    }
    return true;
  };
  const writeLater = (tries: number) =>
    page.setTimeout(() => {
      if (write()) return;
      if (tries < MOST_TRIES) writeLater(tries + 1);
      else waiting = [];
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
