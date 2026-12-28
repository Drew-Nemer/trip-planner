/** The hidden button in the trip's frame that opens its settings. */
export const TRIP_SETTINGS_ID = "trip-settings";

/** Opens the trip's name, dates and delete, once the menu has closed. */
export function openTripSettings() {
  setTimeout(() => document.getElementById(TRIP_SETTINGS_ID)?.click(), 0);
}
