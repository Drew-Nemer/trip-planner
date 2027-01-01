/** In the address of a new trip: how many places it was given as ideas. */
export const PLACES = "places";

/** The address a new trip opens on, which says so with `SayIdeas`. */
export function sayingIdeas(href: string, count: number): string {
  if (count === 0) return href;
  return `${href}${href.includes("?") ? "&" : "?"}${PLACES}=${count}`;
}

/** "2 places are in Ideas", or null for an address that says no such thing. */
export function ideasSaid(count: string | null): string | null {
  if (!count || !/^[1-9]\d{0,3}$/.test(count)) return null;
  return count === "1" ? "1 place is in Ideas" : `${count} places are in Ideas`;
}
