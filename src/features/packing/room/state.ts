import type { Bag, Person } from "@/lib/database.types";
import { sortBags } from "../bags";
import {
  type PackingShow,
  type PackingSort,
  toPackingShow,
  toPackingSort,
} from "../group";

/** Three ways to look at the same bag. */
export const ROOM_VIEWS = ["open", "list", "looks"] as const;
export type RoomView = (typeof ROOM_VIEWS)[number];

/** What the list is split by. */
export const ROOM_GROUPS = ["kind", "bag", "person"] as const;
export type RoomGroup = (typeof ROOM_GROUPS)[number];

/** The stop that holds the whole trip, before the bags themselves. */
export const ALL_BAGS = "all";

export type RoomState = {
  /** The open bag's id, or `ALL_BAGS`. */
  bag: string;
  /** The pile that is spread out in it, by its kind: "coats". */
  pile: string | null;
  view: RoomView;
  show: PackingShow;
  group: RoomGroup;
  sort: PackingSort;
  /** Everyone's things, one person's, or the shared ones. */
  who: string;
};

export type RoomQuery = Partial<
  Record<
    | "bag"
    | "pile"
    | "view"
    | "by"
    | "show"
    | "packed"
    | "group"
    | "sort"
    | "who",
    string
  >
>;

/**
 * Reads the address. A link written before the open bag existed still opens
 * the list it meant: "by=bag", "view=people" and "packed=hide".
 */
export function readRoom(query: RoomQuery, bags: Pick<Bag, "id">[]): RoomState {
  const oldGroup =
    query.view === "bags" || query.by === "bag"
      ? "bag"
      : query.view === "people"
        ? "person"
        : undefined;
  const show = toPackingShow(
    query.show ?? (query.packed === "hide" ? "left" : undefined),
  );
  const view = ROOM_VIEWS.find((one) => one === query.view);
  const bag = bags.find((bag) => bag.id === query.bag)?.id ?? ALL_BAGS;
  return {
    bag,
    pile: bag === ALL_BAGS ? null : (query.pile ?? null),
    view: view ?? (oldGroup || show !== "all" ? "list" : "open"),
    show,
    group:
      ROOM_GROUPS.find((one) => one === (query.group ?? oldGroup)) ?? "kind",
    sort: toPackingSort(query.sort),
    who: query.who ?? "all",
  };
}

/** The address of a state. The usual choices are left out of it. */
export function roomQuery(state: RoomState): string {
  const query = new URLSearchParams();
  if (state.bag !== ALL_BAGS) query.set("bag", state.bag);
  if (state.pile && state.view === "open") query.set("pile", state.pile);
  if (state.view !== "open" || state.show !== "all") {
    query.set("view", state.view);
  }
  if (state.show !== "all") query.set("show", state.show);
  if (state.group !== "kind") query.set("group", state.group);
  if (state.sort !== "left") query.set("sort", state.sort);
  if (state.who !== "all") query.set("who", state.who);
  const text = query.toString();
  return text ? `?${text}` : "";
}

/** All bags first, then each bag that is coming, in the order they stand. */
export function stopsOf(
  bags: Bag[],
  people: Person[],
): { id: string; name: string }[] {
  return [
    { id: ALL_BAGS, name: "All bags" },
    ...sortBags(bags, people).map(({ id, name }) => ({ id, name })),
  ];
}
