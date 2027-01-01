import type { BagOnTrip } from "@/features/packing/bags";
import { detailsOf } from "@/features/packing/details";
import type {
  Activity,
  Database,
  PackingItem,
  Trip,
} from "@/lib/database.types";
import { idFrom } from "@/lib/id-from";
import { isPlaceToGoBack } from "./what-came";

type Tables = Database["public"]["Tables"];
type NewTrip = Pick<Trip, "id" | "space_id" | "start_date" | "end_date">;

/** What was on an old trip, as it is saved. */
export type OldRows = {
  items: PackingItem[];
  bags: BagOnTrip[];
  plans: Activity[];
};

/** Pages of a booking, by what stands in their address. */
const OF_A_BOOKING =
  /\d{5,}|book|reserv|confirm|itinerar|order|ticket|checkout|manage/i;

/** A place's own website comes along, the page of last year's booking not. */
export function websiteOf(url: string | null): string | null {
  if (!url || !URL.canParse(url)) return null;
  const { pathname, search, hash } = new URL(url);
  return search || hash || OF_A_BOOKING.test(pathname) ? null : url;
}

/**
 * What was picked from an old trip, as rows of a new one: like it was, and
 * with nothing done yet. Written out field by field, so that a field added
 * later stays behind until somebody decides that it comes along. Ticks, days,
 * times, booking numbers, costs and notes were about the old trip.
 *
 * Every row's id follows from the new trip and the old row, so saving the same
 * twice makes nothing double.
 */
export function rowsFor(
  trip: NewTrip,
  { items, bags, plans }: OldRows,
  picked: ReadonlySet<string>,
): {
  bags: Tables["trip_bags"]["Insert"][];
  plans: Tables["activities"]["Insert"][];
  things: Tables["packing_items"]["Insert"][];
} {
  const { id: trip_id, space_id } = trip;
  const idFor = (old: string) => idFrom(`${old} on trip ${trip_id}`);
  const comes = (bag: string | null) =>
    bag !== null && picked.has(bag) && bags.some(({ id }) => id === bag);
  const places = plans.filter(
    (plan) => picked.has(plan.id) && isPlaceToGoBack(plan),
  );
  // Nobody sleeps in two hotels at once, so a second one is an idea first.
  const stay =
    trip.end_date > trip.start_date
      ? places.find(({ category }) => category === "lodging")
      : undefined;
  return {
    bags: bags
      .filter(({ id }) => comes(id))
      .map(({ id, inside }) => ({
        trip_id,
        bag_id: id,
        space_id,
        inside: comes(inside) ? inside : null,
      })),
    // Each row names every column it may fill, because in one insert a column
    // that only some rows name is empty in the others, and not its default.
    plans: places.map((plan) => ({
      id: idFor(plan.id),
      trip_id,
      space_id,
      title: plan.title,
      category: plan.category,
      location: plan.location,
      phone: plan.phone,
      url: websiteOf(plan.url),
      lat: plan.lat,
      lon: plan.lon,
      located_as: plan.located_as,
      entry: plan.entry,
      goers: plan.goers,
      day: trip.start_date,
      // An idea has a day too, but nothing shows it there until it is placed.
      status: plan === stay ? ("planned" as const) : ("idea" as const),
      on_shelf: plan !== stay,
      end_day: plan === stay ? trip.end_date : null,
    })),
    things: items
      .filter(({ id }) => picked.has(id))
      .map((item) => {
        // Where it was in the room was about that room.
        const { spot: _, ...details } = detailsOf(item);
        const isInBag = comes(item.bag_id);
        return {
          id: idFor(item.id),
          trip_id,
          space_id,
          name: item.name,
          category: item.category,
          person_id: item.person_id,
          size: item.size,
          slot: item.slot,
          look: item.look,
          quantity: item.quantity,
          details,
          bag_id: isInBag ? item.bag_id : null,
          bag: isInBag ? item.bag : null,
          pocket: isInBag ? item.pocket : null,
        };
      }),
  };
}
