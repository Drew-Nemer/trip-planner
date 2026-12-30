/** The hidden button in the trip's frame that opens its settings. */
export const TRIP_SETTINGS_ID = "trip-settings";

/** The same for what to check before the trip. Not there without anything. */
export const TRIP_CHECKS_ID = "trip-checks";

/** Waits for a menu to close first, which would take the focus back. */
const press = (id: string) =>
  setTimeout(() => document.getElementById(id)?.click(), 0);

/** Opens the trip's name, dates and delete. */
export const openTripSettings = () => {
  press(TRIP_SETTINGS_ID);
};

/** Opens what still needs a look before the trip. */
export const openTripChecks = () => {
  press(TRIP_CHECKS_ID);
};

/**
 * How many things that is, and what the first one is. Null when the trip has no
 * such list.
 */
export function thingsToCheck() {
  const button = document.getElementById(TRIP_CHECKS_ID);
  if (!button) return null;
  const [count, first] = Array.from(button.children, (one) => one.textContent);
  return { count: Number(count), first };
}
