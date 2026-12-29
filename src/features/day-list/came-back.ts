import { readStored, store } from "@/features/navigation/storage";

const key = (tripId: string) => `day-list-height:${tripId}`;

/** Only the page that was loaded can be one that was there before. */
let isFirst = true;

/**
 * How far down the list was before this very page was loaded again. A browser
 * puts a page back by itself, but gives up before the days have arrived.
 */
export function heightBefore(tripId: string): number {
  const first = isFirst;
  isFirst = false;
  const [load] = performance.getEntriesByType(
    "navigation",
  ) as PerformanceNavigationTiming[];
  const again = load?.type === "reload" || load?.type === "back_forward";
  // It may have been another page that was loaded, before coming here.
  if (!first || !again || load.name !== window.location.href) return 0;
  return Number(readStored("sessionStorage", key(tripId))) || 0;
}

/** Remembers how far down the list is when its page goes. */
export function keepHeight(tripId: string): () => void {
  const onLeave = () =>
    store("sessionStorage", key(tripId), String(Math.round(window.scrollY)));
  window.addEventListener("pagehide", onLeave);
  return () => window.removeEventListener("pagehide", onLeave);
}
