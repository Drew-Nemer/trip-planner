/** Every in-app URL is built here, so the shape of a link is decided in one place. */
export const routes = {
  space: (spaceKey: string) => `/s/${spaceKey}`,
  trip: (spaceKey: string, tripId: string) => `/s/${spaceKey}/t/${tripId}`,
  packing: (spaceKey: string, tripId: string) =>
    `/s/${spaceKey}/t/${tripId}/packing`,
  outfits: (spaceKey: string, tripId: string) =>
    `/s/${spaceKey}/t/${tripId}/outfits`,
  todos: (spaceKey: string, tripId: string) =>
    `/s/${spaceKey}/t/${tripId}/todos`,
};
