/** Plans for the tests of the map: two days in Seattle from one hotel. */
import type { Stop } from "@/features/board/stops";
import { stopsOf } from "@/features/board/stops";
import { buildItinerary } from "@/features/itinerary/days";
import { type Ground, groundOf } from "@/features/travel/base";
import type { Activity } from "@/lib/database.types";
import { trackOf } from "./track";

export const DAY = "2027-06-12";
export const NEXT = "2027-06-13";
export const TRIP = { start_date: DAY, end_date: NEXT };

export const at = (lat: number, lon: number) => ({ lat, lon });
export const HOTEL = at(47.6082, -122.3352);
export const MARKET = at(47.6097, -122.3422);
export const GARDEN = at(47.6205, -122.3505);
export const FERRY = at(47.6025, -122.3385);
export const ISLAND = at(47.6231, -122.5102);

export const plan = (id: string, over: Partial<Activity> = {}) =>
  ({
    id,
    title: id,
    category: "activity",
    status: "planned",
    day: DAY,
    start_time: null,
    end_time: null,
    end_day: null,
    location: null,
    lat: null,
    lon: null,
    located_as: null,
    travel_mode: null,
    travel_minutes: null,
    leave_at: null,
    place_at: null,
    arrives_at: null,
    goes_to: null,
    on_shelf: false,
    created_at: "2027-01-01T00:00:00Z",
    ...over,
  }) as Activity;

export const hotel = plan("hotel", {
  title: "Check in at Pine Inn",
  category: "lodging",
  start_time: "15:00:00",
  end_day: NEXT,
  end_time: "11:00:00",
  ...HOTEL,
});

export const daysFrom = (
  plans: Activity[],
  {
    home = null,
    tripMode = "drive",
  }: Partial<Pick<Ground, "home">> & { tripMode?: "drive" | "walk" } = {},
) => {
  const ground = groundOf(TRIP, [], plans, home);
  return stopsOf(buildItinerary(TRIP, plans), [], null).map(({ day, stops }) =>
    trackOf(day, stops, { ground, timings: new Map(), tripMode }),
  );
};

export const names = (halts: { stop: Stop | null; key: string }[]) =>
  halts.map(({ stop, key }) => stop?.id ?? key);
