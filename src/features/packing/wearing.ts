import { isReturn } from "@/features/itinerary/kinds";
import { isWornIn, type Mark, shownChoice } from "@/features/outfits/choices";
import type { Activity, Outfit, PackingItem, Trip } from "@/lib/database.types";

/** The heading for what they have on when they leave. */
export const WORN = "Wearing it there";

/** As much of the looks as it takes to know who travels in what. */
type Looks = {
  outfits: Pick<
    Outfit,
    | "id"
    | "person_id"
    | "day"
    | "time_of_day"
    | "chosen_choice"
    | "choice_count"
  >[];
  items: { outfit_id: string; packing_item_id: string; choices: Mark }[];
  activities: { outfit_id: string; activity_id: string }[];
};

type Plan = Pick<
  Activity,
  "id" | "title" | "category" | "status" | "day" | "start_time" | "goes_to"
>;

/**
 * The rides that take them there, the first one first: those of the first day,
 * up to checking in or to the first plan that comes between. A taxi to dinner
 * that evening is not one. A ride nobody gave a time is most likely the
 * journey itself, so where there is one, no other counts.
 */
function ridesThere(day: string, plans: Plan[]): string[] {
  const those = plans.filter(
    (plan) =>
      plan.day === day && plan.status !== "idea" && plan.status !== "skipped",
  );
  const isRide = (plan: Plan) => plan.category === "travel" && !isReturn(plan);
  const untimed = those.filter((plan) => isRide(plan) && !plan.start_time);
  if (untimed.length > 0) return untimed.map(({ id }) => id);
  const rides: string[] = [];
  const timed = those
    .flatMap((plan) => (plan.start_time ? [{ plan, at: plan.start_time }] : []))
    .sort((a, b) => a.at.localeCompare(b.at));
  for (const { plan } of timed) {
    if (isRide(plan)) rides.push(plan.id);
    else if (rides.length > 0 || plan.category === "lodging") break;
  }
  return rides;
}

/**
 * The things each person travels there in: the pieces of their look for the
 * ride, or for the travel part of the first day. Nobody packs what they have
 * on. Only a look that says so counts, never a guess: a dinner dress that
 * quietly left the list would be left at home.
 */
export function wornThere(
  trip: Pick<Trip, "start_date">,
  plans: Plan[],
  looks: Looks,
): string[] {
  const rides = ridesThere(trip.start_date, plans);
  const rankOf = ({ id, day, time_of_day }: Looks["outfits"][number]) => {
    const ranks = looks.activities
      .filter((link) => link.outfit_id === id)
      .map((link) => rides.indexOf(link.activity_id))
      .filter((at) => at >= 0);
    if (ranks.length > 0) return Math.min(...ranks);
    return day === trip.start_date && time_of_day === "travel"
      ? rides.length
      : null;
  };
  const first = new Map<
    string | null,
    { look: Looks["outfits"][number]; rank: number }
  >();
  for (const look of looks.outfits) {
    const rank = rankOf(look);
    const known = first.get(look.person_id);
    if (rank !== null && (!known || rank < known.rank)) {
      first.set(look.person_id, { look, rank });
    }
  }
  return [...first.values()].flatMap(({ look }) =>
    looks.items
      .filter(
        (link) =>
          link.outfit_id === look.id &&
          isWornIn(link.choices, shownChoice(look)),
      )
      .map((link) => link.packing_item_id),
  );
}

/**
 * Whether someone has it on when they leave, so it is neither packed nor left
 * to pack. Once it is in a bag, or meant for one, it is packed like the rest.
 * Of two pairs of jeans one still has to be packed, so those stay on the list.
 */
export function isWearing(
  item: Pick<PackingItem, "id" | "quantity" | "packed" | "bag_id">,
  worn: ReadonlySet<string>,
): boolean {
  return (
    worn.has(item.id) && item.quantity === 1 && !item.packed && !item.bag_id
  );
}

/** Marks each thing that someone has on when they leave. */
export const withWearing = <Item extends Parameters<typeof isWearing>[0]>(
  items: Item[],
  worn: ReadonlySet<string>,
): (Item & { wearing?: true })[] =>
  items.map((item) =>
    isWearing(item, worn) ? { ...item, wearing: true } : item,
  );
