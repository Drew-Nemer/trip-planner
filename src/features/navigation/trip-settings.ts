/** The hidden button in the trip's frame that opens its settings. */
export const TRIP_SETTINGS_ID = "trip-settings";

/** Waits for a menu to close first, which would take the focus back. */
const press = (id: string) =>
  setTimeout(() => document.getElementById(id)?.click(), 0);

/** Opens the trip's name, dates and delete. */
export const openTripSettings = () => {
  press(TRIP_SETTINGS_ID);
};
