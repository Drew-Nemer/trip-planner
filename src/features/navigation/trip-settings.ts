/** The hidden button in the trip's frame that opens its settings. */
export const TRIP_SETTINGS_ID = "trip-settings";

/** The same for who is coming, and the invite. */
export const TRIP_PEOPLE_ID = "trip-people";

/** The same for what to check before the trip. Not there without anything. */
export const TRIP_CHECKS_ID = "trip-checks";

/** Waits for a menu to close first, which would take the focus back. */
const press = (id: string) =>
  setTimeout(() => document.getElementById(id)?.click(), 0);

/** Opens the trip's name, dates and delete. */
export const openTripSettings = () => {
  press(TRIP_SETTINGS_ID);
};

/** Opens who is coming, where people are added and invited. */
export const openTripPeople = () => {
  press(TRIP_PEOPLE_ID);
};

/** Opens what still needs a look before the trip. */
export const openTripChecks = () => {
  press(TRIP_CHECKS_ID);
};

/** How many things that is, or null when the trip has no such list. */
export function thingsToCheck(): number | null {
  const button = document.getElementById(TRIP_CHECKS_ID);
  return button && Number(button.textContent);
}
