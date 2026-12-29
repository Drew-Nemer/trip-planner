/**
 * Kept in the browser: "localStorage" for good, "sessionStorage" for as long
 * as the app stays open. Both shrug when a browser allows no storage.
 */
type Area = "localStorage" | "sessionStorage";

export function readStored(area: Area, key: string): string | null {
  try {
    return window[area].getItem(key);
  } catch {
    return null;
  }
}

export function store(area: Area, key: string, value: string): void {
  try {
    window[area].setItem(key, value);
  } catch {
    // Trips then open on what fits the moment every time.
  }
}
