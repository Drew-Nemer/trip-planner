"use client";

/**
 * Notes in the address where someone is on the page that is open, so that
 * going back returns there. The router is not told: `useSearchParams` keeps
 * what the page was opened with. Told while it re-reads the page, which
 * `AutoRefresh` does every few seconds, it would load the whole page anew.
 *
 * A re-read also puts back the address it knows. So call this again when the
 * page has been drawn with what came back.
 */
export function noteInAddress(changes: Record<string, string | null>) {
  const query = new URLSearchParams(window.location.search);
  for (const [name, value] of Object.entries(changes)) {
    if (value === null) query.delete(name);
    else query.set(name, value);
  }
  const { pathname, hash, search } = window.location;
  const text = query.size > 0 ? `?${query}` : "";
  if (text === search) return;
  // With the router's own state in it, it is taken for one of its own.
  window.history.replaceState(
    window.history.state,
    "",
    `${pathname}${text}${hash}`,
  );
}
