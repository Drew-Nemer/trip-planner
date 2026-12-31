import { describe, expect, it, vi } from "vitest";
import { leftToPack, looksOf } from "@/features/board/stops";
import { packingState } from "@/features/outfits/looks";
import type { OutfitView } from "@/features/outfits/queries";
import type { PackingItem } from "@/lib/database.types";
import { isToPack } from "./leg";
import { isWearing, withWearing, wornThere } from "./wearing";

vi.mock("server-only", () => ({}));

type Args = Parameters<typeof wornThere>;
type Plan = Args[1][number];
type Look = Args[2]["outfits"][number];

const FRIDAY = "2027-02-05";
const trip = { start_date: FRIDAY };

const plan = (id: string, over: Partial<Plan> = {}): Plan => ({
  id,
  title: id,
  category: "activity",
  status: "planned",
  day: FRIDAY,
  start_time: null,
  goes_to: null,
  ...over,
});
const ride = (id: string, start_time: string | null = null) =>
  plan(id, { category: "travel", start_time });

/** Looks by name: what each wears, and the plans it is for. */
const looks = (
  all: Record<
    string,
    { wears: string[]; for?: string[] } & Partial<Omit<Look, "id">>
  >,
): Args[2] => ({
  outfits: Object.entries(all).map(([id, look]) => ({
    id,
    person_id: look.person_id ?? "maya",
    day: look.day ?? null,
    time_of_day: look.time_of_day ?? null,
    chosen_choice: null,
    choice_count: 1,
  })),
  items: Object.entries(all).flatMap(([outfit_id, { wears }]) =>
    wears.map((packing_item_id) => ({
      outfit_id,
      packing_item_id,
      choices: null,
    })),
  ),
  activities: Object.entries(all).flatMap(([outfit_id, look]) =>
    (look.for ?? []).map((activity_id) => ({ outfit_id, activity_id })),
  ),
});

describe("what is worn on the way there", () => {
  const dressed = looks({
    dinner: { wears: ["red dress"], for: ["Dinner"] },
    coach: { wears: ["jeans", "parka"], for: ["Coach"] },
  });

  it("is the look for the ride on the first day", () => {
    const plans = [ride("Coach"), plan("Dinner", { start_time: "19:00:00" })];
    expect(wornThere(trip, plans, dressed)).toEqual(["jeans", "parka"]);
  });

  it("is never guessed from a look for something else that day", () => {
    const plans = [
      ride("Train", "09:00:00"),
      plan("Dinner", { start_time: "19:00:00" }),
    ];
    expect(wornThere(trip, plans, dressed)).toEqual([]);
    expect(wornThere(trip, [plan("Dinner")], dressed)).toEqual([]);
  });

  it("is not what they wear in the taxi to dinner", () => {
    const evening = looks({
      dinner: { wears: ["red dress"], for: ["Taxi", "Dinner"] },
    });
    const dinner = [
      ride("Taxi", "18:30:00"),
      plan("Dinner", { start_time: "19:00:00" }),
    ];
    const inn = plan("Inn", { category: "lodging", start_time: "15:00:00" });
    for (const before of [[ride("Coach")], [ride("Coach", "09:00:00")], []]) {
      expect(wornThere(trip, [...before, inn, ...dinner], evening)).toEqual([]);
    }
  });

  it("counts a second train, and breakfast before the first", () => {
    const plans = [
      ride("Second train", "11:00:00"),
      plan("Breakfast", { start_time: "07:00:00" }),
      ride("Train", "09:00:00"),
    ];
    const second = looks({ day: { wears: ["jeans"], for: ["Second train"] } });
    expect(wornThere(trip, plans, second)).toEqual(["jeans"]);
  });

  it("is not for a ride that is only an idea, another day or the way back", () => {
    for (const over of [
      { status: "idea" as const },
      { day: "2027-02-06" },
      { goes_to: "home" as const },
    ]) {
      const plans = [{ ...ride("Coach"), ...over }];
      expect(wornThere(trip, plans, dressed)).toEqual([]);
    }
  });

  it("is the travel look of the first day when no look is for a ride", () => {
    const travel = looks({
      ride: { wears: ["leggings"], day: FRIDAY, time_of_day: "travel" },
      home: { wears: ["jeans"], day: "2027-02-07", time_of_day: "travel" },
      evening: { wears: ["dress"], day: FRIDAY, time_of_day: "evening" },
    });
    expect(wornThere(trip, [], travel)).toEqual(["leggings"]);
  });

  it("is one look for each person", () => {
    const both = looks({
      hers: { wears: ["jeans"], for: ["Coach"] },
      spare: { wears: ["skirt"], for: ["Coach"] },
      his: { wears: ["chinos"], for: ["Coach"], person_id: "leo" },
    });
    expect(wornThere(trip, [ride("Coach")], both)).toEqual(["jeans", "chinos"]);
  });

  it("wears one choice, and the other still has to be packed", () => {
    const two = looks({ coach: { wears: ["jeans"], for: ["Coach"] } });
    two.outfits[0].choice_count = 2;
    two.items.push(
      { outfit_id: "coach", packing_item_id: "parka", choices: [1] },
      { outfit_id: "coach", packing_item_id: "blazer", choices: [2] },
    );
    expect(wornThere(trip, [ride("Coach")], two)).toEqual(["jeans", "parka"]);
  });
});

describe("isWearing", () => {
  const worn = new Set(["parka"]);
  const parka = { id: "parka", quantity: 1, packed: false, bag_id: null };

  it("holds until the thing is packed or meant for a bag", () => {
    expect(isWearing(parka, worn)).toBe(true);
    expect(isWearing({ ...parka, packed: true }, worn)).toBe(false);
    expect(isWearing({ ...parka, bag_id: "duffel" }, worn)).toBe(false);
    expect(isWearing({ ...parka, id: "dress" }, worn)).toBe(false);
  });

  it("leaves two of a thing to pack: nobody wears both", () => {
    expect(isWearing({ ...parka, quantity: 2 }, worn)).toBe(false);
  });
});

describe("what is left to pack", () => {
  const thing = (id: string, over: Partial<PackingItem> = {}) =>
    ({
      id,
      name: id,
      category: "clothing",
      quantity: 1,
      packed: false,
      packed_at: null,
      bag_id: null,
      slot: null,
      look: null,
      ...over,
    }) as PackingItem;
  const outfit = (pieces: PackingItem[]) =>
    ({
      id: "look",
      name: "Look",
      pieces,
      looks: [pieces],
      chosen_choice: null,
      choice_count: 1,
      styling: null,
    }) as unknown as OutfitView;
  /** As the list, the path and Outfits each count it. */
  const counts = (pieces: PackingItem[]) => {
    const look = outfit(pieces);
    return [
      pieces.filter(isToPack).length,
      leftToPack(looksOf([look], () => "").look, 0),
      packingState(look).left,
    ];
  };

  it("is the same number everywhere, without what is worn there", () => {
    const [coat, scarf] = [thing("Parka"), thing("Scarf")];
    expect(counts([coat, scarf])).toEqual([2, 2, 2]);
    const marked = withWearing([coat, scarf], new Set(["Parka"]));
    expect(counts(marked)).toEqual([1, 1, 1]);
  });

  it("says so of a look that is worn there, and Packed of one in the bag", () => {
    const worn = withWearing([thing("Parka")], new Set(["Parka"]));
    expect(packingState(outfit(worn)).text).toBe("Wearing it there");
    const packed = [thing("Parka", { packed: true })];
    expect(packingState(outfit(packed)).text).toBe("Packed");
  });
});
