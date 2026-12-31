import { tryOut } from "./try-out";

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
  | "performance"
> & {
  /** What the server sent for the app, until the app has read it. */
  __next_f?: unknown[];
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

  const PARTS = "script[async][src], link[rel=stylesheet]";
  const lacksAPart = () => {
    if (hasFailed) return;
    hasFailed = true;
    page.setTimeout(() => openAgain(() => !isLeaving, "slow"), 1000);
  };
  page.addEventListener(
    "error",
    ({ target }) => {
      // Only what the page came with. What the app fetches later has its own
      // ways to do without, and somebody may be typing by then.
      const isPart =
        page.document.readyState !== "complete" &&
        (target as Partial<Element> | null)?.matches?.(PARTS);
      if (isPart) lacksAPart();
    },
    true,
  );
  // On a slow phone a file may have failed before anybody listened here. Now
  // that each has come or failed, what was sent for the app still lies there
  // if the app never started, and some browsers know how each file went. One
  // that gives no file a 200 doesn't know.
  page.addEventListener("load", () => {
    const parts = [...page.document.querySelectorAll(PARTS)];
    const answers = parts.map((part) => {
      const { src, href } = part as Partial<
        HTMLScriptElement & HTMLLinkElement
      >;
      const tries = page.performance.getEntriesByName(src ?? href ?? "");
      return (tries as PerformanceResourceTiming[]).at(-1)?.responseStatus;
    });
    const isLost = (answer = 200) => answer === 0 || answer >= 400;
    const knows = answers.includes(200);
    if (page.__next_f?.length || (knows && answers.some(isLost))) {
      lacksAPart();
    }
  });

  // The server may send the same mark on a page that is still empty, and that
  // one the app fills in itself.
  const isBroken = () =>
    !!page.document.querySelector("html#__next_error__ form");
  const look = () => {
    if (!isBroken()) return;
    broken.disconnect();
    // biome-ignore lint/suspicious/noExplicitAny: for one try only
    (page as any).tried?.broke();
    // Safari lets go of files as soon as a page is being left, which may break
    // it just before the next one is there. Then that one goes first.
    page.setTimeout(
      () => openAgain(isBroken, "newest"),
      isLeaving ? 8000 : 1000,
    );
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
  `(${tryOut})(window,"R2");(${openWhole})(window)`,
)}`;
