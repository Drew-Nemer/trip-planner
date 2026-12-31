/** The parts of a window it needs, so a test can play one. */
type Page = Pick<
  Window,
  | "addEventListener"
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

  const openAgain = (nextTime: "slow" | "newest") => {
    if (isOpening) return;
    try {
      const kept = page.sessionStorage.getItem(TRIED);
      const tried: number[] = JSON.parse(kept ?? "[]");
      const lately = tried.filter((at) => Date.now() - at < 60_000);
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
      page.setTimeout(() => {
        if (!isLeaving) openAgain("slow");
      }, 1000);
    },
    true,
  );

  const root = page.document.documentElement;
  const isBroken = () => root.id === "__next_error__";
  const broken = new page.MutationObserver(() => {
    if (!isBroken()) return;
    broken.disconnect();
    // Safari lets go of files as soon as a page is being left, which may break
    // it just before the next one is there. Then that one goes first.
    page.setTimeout(
      () => {
        if (isBroken()) openAgain("newest");
      },
      isLeaving ? 8000 : 1000,
    );
  });
  broken.observe(root, { attributeFilter: ["id"] });
}

/**
 * As the address of a script: one written into the page would wait for the
 * styles, and by then a file may have failed unseen.
 */
export const WHOLE_PAGE = `data:text/javascript,${encodeURIComponent(
  `(${openWhole})(window)`,
)}`;
