import { useEffect } from "react";
import { takeTapped } from "./this-phone";

/** Whether this page was opened by the tap, on the page it asked for. */
function cameFor(to: URL, at: number): boolean {
  const [entry] = performance.getEntriesByType("navigation");
  if (!entry || performance.timeOrigin < at) return false;
  // The address it was opened with: the page may have tidied its own since.
  const first = new URL(entry.name);
  return first.pathname === to.pathname && first.search === to.search;
}

/** Goes to the page of a reminder that was tapped, if the phone didn't. */
export function useTapped() {
  useEffect(() => {
    const go = async () => {
      if (document.hidden) return;
      const tapped = await takeTapped();
      if (!tapped) return;
      const { origin, pathname, search } = window.location;
      const to = new URL(tapped.open, origin);
      if (to.origin !== origin || cameFor(to, tapped.at)) return;
      // Loaded whole, because what comes after the # is only read on the way
      // in. Half-typed text is kept through that.
      if (to.pathname === pathname && to.search === search) {
        window.history.replaceState(null, "", to);
        window.location.reload();
      } else {
        window.location.assign(to);
      }
    };
    // A note that can't be read is no reason to disturb the page.
    const quietly = () => void go().catch(() => {});
    quietly();
    const phone = navigator.serviceWorker;
    phone?.addEventListener("message", quietly);
    document.addEventListener("visibilitychange", quietly);
    return () => {
      phone?.removeEventListener("message", quietly);
      document.removeEventListener("visibilitychange", quietly);
    };
  }, []);
}
