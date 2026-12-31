import type { BagOnTrip } from "@/features/packing/bags";
import { detailsOf } from "@/features/packing/details";
import { byWhatItIs, ON_THE_BED } from "@/features/packing/group";
import { underHeadings } from "@/features/packing/headings";
import { type OwnerMark, ownerMarks } from "@/features/packing/room/owners";
import type { BuildingName } from "@/features/pictures/building-files";
import { planBuilding } from "@/features/pictures/buildings";
import type { Scene } from "@/features/pictures/scenery";
import type { Activity, PackingItem, Person } from "@/lib/database.types";

/** A trip that is over, to start a new one from. */
export type OldTrip = {
  id: string;
  name: string;
  scene: Scene;
  /** What "Where to?" says once this trip is picked. */
  place: string;
};

/** One thing that was on its list. */
export type OldThing = Pick<
  PackingItem,
  "id" | "name" | "category" | "slot" | "look" | "quantity"
> & {
  /** Why it stays home, or where it came from. */
  note: string | null;
  /** Whose it is, on a list of more than one person. */
  owner: OwnerMark | null;
};

/** What an old trip has to bring along, sorted the way it is picked from. */
export type WhatCame = {
  bags: Pick<BagOnTrip, "id" | "name" | "kind" | "color" | "inside">[];
  places: { id: string; name: string; building: BuildingName }[];
  groups: { key: string; label: string; things: OldThing[] }[];
  /** Not coming unless somebody says so, each with the reason. */
  out: OldThing[];
};

/**
 * Where the last trip went, as somebody would type it. A trip with several
 * stops is none of them alone, so its own name says it better.
 */
export const placeFrom = (name: string, stops: { place: string }[]): string =>
  stops.length === 1 ? stops[0].place : name;

/** Somewhere to go back to: a bed, a table or a slope, and not the way there. */
export function isPlaceToGoBack(
  plan: Pick<Activity, "category" | "goes_to" | "on_shelf" | "status"> &
    Parameters<typeof planBuilding>[0],
): boolean {
  return (
    plan.category !== "travel" &&
    plan.goes_to === null &&
    !plan.on_shelf &&
    plan.status !== "skipped" &&
    planBuilding(plan) !== null
  );
}

/** Why a thing stays home this time, unless it is picked after all. */
function whyOut(item: PackingItem): string | null {
  if (item.home === "used_up") return "Used up";
  if (item.home === "left") return item.packed ? "Left behind" : "Stayed home";
  // It has been given by now.
  const { for: to } = detailsOf(item);
  return to ? `Gift for ${to}` : null;
}

const same = (text: string | null) => text?.trim().toLowerCase() ?? "";

/** The same place on several days is one place to go back to. */
function onceEach(plans: Activity[]): Activity[] {
  const seen = new Set<string>();
  return plans.filter(({ title, location }) => {
    const key = `${same(title)}|${same(location)}`;
    return !seen.has(key) && seen.add(key);
  });
}

/** Where they stayed comes first, then the rest in the order it was. */
const staysFirst = (a: Activity, b: Activity) =>
  Number(b.category === "lodging") - Number(a.category === "lodging");

/** Sorts what was on an old trip into what can come along on a new one. */
export function whatCame({
  items,
  bags,
  plans,
  people,
}: {
  items: PackingItem[];
  /** In the order they stand in. */
  bags: BagOnTrip[];
  /** In the order of the trip. */
  plans: Activity[];
  people: Person[];
}): WhatCame {
  // With only one person's things there is nothing to tell apart.
  const owners = new Set(items.map(({ person_id }) => person_id));
  const marks = owners.size > 1 ? ownerMarks(people) : null;
  const things = items.toSorted(byWhatItIs).map((item) => ({
    out: whyOut(item),
    item,
  }));
  const asThing = (item: PackingItem, note: string | null): OldThing => ({
    id: item.id,
    name: item.name,
    category: item.category,
    slot: item.slot,
    look: item.look,
    quantity: item.quantity,
    note,
    owner: marks?.get(item.person_id ?? "") ?? null,
  });
  const coming = things.flatMap(({ out, item }) => (out ? [] : [item]));
  return {
    bags: bags.map(({ id, name, kind, color, inside }) => ({
      id,
      name,
      kind,
      color,
      inside,
    })),
    places: onceEach(plans.filter(isPlaceToGoBack))
      .toSorted(staysFirst)
      .flatMap((plan) => {
        const building = planBuilding(plan);
        return building ? [{ id: plan.id, name: plan.title, building }] : [];
      }),
    groups: underHeadings(coming)
      .toSorted((a, b) => ON_THE_BED.indexOf(a.key) - ON_THE_BED.indexOf(b.key))
      .map(({ key, label, items }) => ({
        key,
        label,
        things: items.map((item) =>
          asThing(item, item.home_only ? "Got there" : null),
        ),
      })),
    out: things.flatMap(({ out, item }) => (out ? [asThing(item, out)] : [])),
  };
}

/** Bags and things come along until somebody says no. Places are asked for. */
export const pickedAtFirst = ({ bags, groups }: WhatCame): string[] => [
  ...bags.map(({ id }) => id),
  ...groups.flatMap(({ things }) => things.map(({ id }) => id)),
];

/** How much of each is picked, for the words on the button and the card. */
export function countPicked(came: WhatCame, picked: string[]) {
  const on = (some: { id: string }[]) =>
    some.filter(({ id }) => picked.includes(id)).length;
  return {
    bags: on(came.bags),
    places: on(came.places),
    things: on([...came.groups.flatMap(({ things }) => things), ...came.out]),
  };
}

const many = (count: number, one: string) =>
  count === 0 ? [] : [`${count} ${one}${count === 1 ? "" : "s"}`];

/** "58 things, 2 places". Bags are only told of when they come empty. */
export function sayPicked({
  bags,
  places,
  things,
}: ReturnType<typeof countPicked>): string {
  const said = [...many(things, "thing"), ...many(places, "place")];
  return (things === 0 ? [...many(bags, "bag"), ...said] : said).join(", ");
}
