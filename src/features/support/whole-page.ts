/** The parts of a window it needs, so a test can play one. */
type Page = Pick<
  Window,
  | "addEventListener"
  | "dispatchEvent"
  | "setTimeout"
  | "sessionStorage"
  | "location"
  | "document"
  | "navigator"
> & {
  navigation?: Pick<EventTarget, "addEventListener">;
  MutationObserver: typeof MutationObserver;
};

/**
 * A page of which one script doesn't come looks as it should, but answers no
 * tap, or ends in an error that waits for somebody. So it opens again by
 * itself, and when that doesn't help, once more with the copy on this phone.
 *
 * The same for a page that broke although all of it came: "This page couldn't
 * load", which Next shows when even the app's own error page can't. There the
 * copy may be what is wrong, so the second time it asks for the newest page.
 *
 * It runs on every page before the app does, and is sent as text (see
 * `WHOLE_PAGE`), so it can't use anything from outside.
 */
export function openWhole(page: Page) {
  const TRIED = "opened-again";
  let isLeaving = false;
  let hasFailed = false;
  let isOpening = false;
  const leaves = () => {
    isLeaving = true;
  };
  page.addEventListener("beforeunload", leaves);
  page.addEventListener("pagehide", leaves);
  // On an iPhone only this one tells before the next page is there.
  page.navigation?.addEventListener("navigate", (event) => {
    const { destination } = event as Event & {
      destination?: { sameDocument: boolean };
    };
    if (!destination?.sameDocument) leaves();
  });

  const openAgain = (isNeeded: () => boolean, nextTime: "slow" | "newest") => {
    if (isOpening || !isNeeded()) return;
    // Whoever is still sending something says no, see `underway.tsx`.
    if (!page.dispatchEvent(new Event("open-again", { cancelable: true }))) {
      page.setTimeout(() => openAgain(isNeeded, nextTime), 1000);
      return;
    }
    try {
      const kept = page.sessionStorage.getItem(TRIED);
      const tried: number[] = JSON.parse(kept ?? "[]");
      // Long enough that a page which takes its time can't go on for ever.
      const lately = tried.filter((at) => Date.now() - at < 600_000);
      if (lately.length > 1) return;
      page.sessionStorage.setItem(
        TRIED,
        JSON.stringify([...lately, Date.now()]),
      );
      if (lately.length === 1) {
        const worker = page.navigator.serviceWorker?.controller;
        worker?.postMessage({ type: nextTime });
      }
      isOpening = true;
      page.location.reload();
    } catch {
      // Without a place to count, it could go on for ever.
    }
  };

  page.addEventListener(
    "error",
    ({ target }) => {
      // Only what the page came with. What the app fetches later has its own
      // ways to do without, and somebody may be typing by then.
      const isPart =
        page.document.readyState !== "complete" &&
        (target as Partial<Element> | null)?.matches?.(
          "script[async][src], link[rel=stylesheet]",
        );
      if (!isPart || hasFailed) return;
      hasFailed = true;
      page.setTimeout(() => openAgain(() => !isLeaving, "slow"), 1000);
    },
    true,
  );

  // The server may send the same mark on a page that is still empty, and that
  // one the app fills in itself.
  const isBroken = () =>
    !!page.document.querySelector("html#__next_error__ form");
  // For one try on the simulated iPhone: writes on the page what went wrong,
  // and leaves it there for a while before the page opens again.
  // biome-ignore lint/suspicious/noExplicitAny: React's own insides
  const all = page as any;
  const said: string[] = [];
  const now = () => Math.round(performance.now());
  const inWords = (it: any) =>
    it && typeof it === "object" && ("stack" in it || "message" in it)
      ? `${it.name}: ${it.message}${it.digest ? ` #${it.digest}` : ""}\n${`${it.stack}`.split("\n").slice(0, 14).join("\n")}${it.cause ? `\nCAUSE ${it.cause} ${it.cause?.stack ?? ""}` : ""}`
      : String(it);
  const facts = (when: string) => {
    try {
      const { activation, currentEntry } = all.navigation ?? {};
      return `${when} ${now()} ${page.document.readyState} state:${!!all.history.state?.__NA} same-entry:${activation?.entry?.key === currentEntry?.key} ${activation?.navigationType} n:${all.history.length} from:${!!page.document.referrer}`;
    } catch (fault) {
      return `${when} ${fault}`;
    }
  };
  said.push(facts("start"));
  const plain = console.error;
  console.error = (...what: unknown[]) => {
    said.push(`${now()} said ${what.map(inWords).join(" ")}`);
    plain(...what);
  };
  all.addEventListener("error", (event: any) => {
    if (event.message)
      said.push(`${now()} error ${inWords(event.error ?? event.message)}`);
  });
  all.addEventListener("unhandledrejection", (event: any) =>
    said.push(`${now()} rejected ${inWords(event.reason)}`),
  );
  const tell = () => {
    const html: any = page.document.documentElement;
    const key = Object.keys(html).find((it) => it.startsWith("__reactFiber$"));
    let at = key && html[key];
    while (at && !at.stateNode?.state?.error) at = at.return;
    const thrown = at?.stateNode.state.error;
    const text = [
      `THROWN ${inWords(thrown?.thrownValue ?? thrown)}`,
      facts("now"),
      ...said,
    ]
      .join("\n")
      .replace(/https?:\/\/[^/\s]+/g, "")
      .replace(/\/s\/[^/"\s?]+/g, "/s/..")
      .replace(/_next\/static\/(immutable\/)?chunks\//g, "");
    const note = page.document.createElement("pre");
    note.style.cssText =
      "position:fixed;inset:52px 6px 6px;z-index:9;margin:0;overflow:auto;font:10px/1.35 monospace;white-space:pre-wrap;word-break:break-all;background:#fff;color:#000";
    note.textContent = text;
    page.document.body.append(note);
    try {
      all.localStorage.setItem("what-broke", text);
    } catch {}
  };
  const look = () => {
    if (!isBroken()) return;
    broken.disconnect();
    tell();
    // Safari lets go of files as soon as a page is being left, which may break
    // it just before the next one is there. Then that one goes first.
    page.setTimeout(() => openAgain(isBroken, "newest"), 40_000);
  };
  const broken = new page.MutationObserver(look);
  broken.observe(page.document.documentElement, { attributeFilter: ["id"] });
  // With every file on the phone, the page may have broken before this runs.
  look();
}

/**
 * As the address of a script: one written into the page would wait for the
 * styles, and by then a file may have failed unseen.
 */
export const WHOLE_PAGE = `data:text/javascript,${encodeURIComponent(
  `(${openWhole})(window)`,
)}`;
