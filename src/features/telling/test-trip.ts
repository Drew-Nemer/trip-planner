/** A made-up trip to tell things to, for tests. */
import {
  dinner,
  FRI,
  lodge,
  MON,
  plan,
  SAT,
  SUN,
  skating,
  TRIP,
} from "@/features/itinerary/test-plans";
import type { OutfitView } from "@/features/outfits/queries";
import type { Activity, PackingItem } from "@/lib/database.types";
import type { Facts } from "./facts";

export const ANN = { id: "ann", name: "Ann" };
export const SAM = { id: "sam", name: "Sam Lee" };

export const SUITCASE = {
  id: "suitcase",
  name: "Blue suitcase",
  kind: "suitcase",
  person_id: ANN.id,
  inside: null,
} as const;
export const CARRY_ON = {
  id: "carry-on",
  name: "Carry-on",
  kind: "carry_on",
  person_id: ANN.id,
  inside: null,
} as const;

export function thing(
  name: string,
  fields: Partial<PackingItem> = {},
): PackingItem {
  return {
    id: name.toLowerCase().replaceAll(" ", "-"),
    space_id: "space",
    trip_id: "trip",
    name,
    quantity: 1,
    packed: false,
    person_id: ANN.id,
    bag_id: null,
    bag: null,
    pocket: null,
    home: null,
    ...fields,
  } as PackingItem;
}

export const PLANS = [
  lodge(),
  dinner({ title: "Dinner at Doc Ponds", day: FRI, status: "booked" }),
  skating(),
  dinner({ title: "Dinner", day: SAT, location: null }),
  plan({
    title: "Spa",
    category: "downtime",
    day: SAT,
    start_time: "10:00",
    end_time: "12:00",
    location: null,
  }),
  plan({
    title: "Ski lesson",
    day: SAT,
    start_time: "09:00",
    end_time: "11:00",
    location: "Pine Mountain, 1 Summit Road",
  }),
];

export const THINGS = [
  thing("Black boots"),
  thing("Snow boots"),
  thing("Red dress"),
  thing("Swimsuit", { packed: true }),
  thing("Umbrella"),
  thing("Wool hat", { person_id: SAM.id }),
  thing("Toothpaste", { person_id: null }),
];

/** A look with one choice, or one for each list of pieces. */
export function look(
  name: string,
  plans: Activity[],
  looks: PackingItem[][],
  fields: Partial<OutfitView> = {},
): OutfitView {
  return {
    id: name.toLowerCase().replaceAll(" ", "-"),
    name,
    person_id: ANN.id,
    day: null,
    day_place: null,
    time_of_day: null,
    choice_count: looks.length,
    chosen_choice: null,
    locked: false,
    pieces: [...new Set(looks.flat())],
    looks,
    plans,
    ...fields,
  } as OutfitView;
}

/** More to wear, with a look for the dinner on Friday and for the skating. */
export function dressed(): Partial<Facts> {
  const [, docPonds, skating] = PLANS;
  const [black, snow, red] = THINGS;
  const beanie = thing("Wool beanie");
  return {
    things: [
      ...THINGS,
      beanie,
      thing("Black dress"),
      thing("Gold heels"),
      thing("Red scarf"),
      thing("Blue suit", { person_id: SAM.id }),
    ],
    looks: [
      look("Doc Ponds", [docPonds], [[red, black]]),
      look(
        "On the ice",
        [skating],
        [
          [black, beanie],
          [snow, beanie],
        ],
      ),
    ],
  };
}

export const facts = (more: Partial<Facts> = {}): Facts => ({
  trip: TRIP,
  now: { today: "2027-03-01", minutes: 12 * 60 },
  around: { days: [FRI, SAT, SUN, MON], near: FRI, today: null },
  plans: PLANS,
  things: THINGS,
  looks: [],
  gone: [thing("Snorkel", { home: "left" })],
  people: [ANN, SAM],
  bags: [SUITCASE, CARRY_ON],
  who: ANN.id,
  me: ANN.id,
  home: "1 Home Street",
  isUnderWay: false,
  ...more,
});
