/** The hidden button in the trip's frame that opens its settings. */
export const TRIP_SETTINGS_ID = "trip-settings";

/** The same for who is coming, and the invite. */
export const TRIP_PEOPLE_ID = "trip-people";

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
