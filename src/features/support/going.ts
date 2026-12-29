/** The app starts on the way to another of its pages. */
const GOING = "trip-going";

type Way = "push" | "replace";

export const announceGoing = (url: string, way: Way) =>
  window.dispatchEvent(new CustomEvent(GOING, { detail: { url, way } }));

/** Calls back whenever the app starts on its way. Gives back what stops it. */
export function followGoing(going: (to: URL, way: Way) => void) {
  const heard = (event: Event) => {
    const { url, way } = (event as CustomEvent<{ url: string; way: Way }>)
      .detail;
    // Said in the middle of the router's own update, whose changes only show
    // once the page is there. This has to show before.
    queueMicrotask(() => going(new URL(url, location.href), way));
  };
  window.addEventListener(GOING, heard);
  return () => window.removeEventListener(GOING, heard);
}
