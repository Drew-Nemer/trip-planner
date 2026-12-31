import type { Bag, PackingItem, Person } from "@/lib/database.types";
import { type BagOnTrip, sortBags, standing } from "../bags";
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
  /**
   * The bag that is looked into on the page of all bags, whose things lie in a
   * tray there. It is kept while something from that tray is open.
   */
  tray: string | null;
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
    | "tray"
    | "pile"
    | "for"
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
 * The bag to open for someone whose clothes were just looked at: the one of
 * their own with most in it, or all the bags when none is theirs.
 */
export function bagFor(
  personId: string,
  bags: Pick<BagOnTrip, "id" | "person_id" | "inside">[],
  items: Pick<PackingItem, "bag_id">[],
): string {
  const inside = (id: string) =>
    items.filter(
      ({ bag_id }) =>
        bag_id === id ||
        bags.some((bag) => bag.inside === id && bag.id === bag_id),
    ).length;
  const [fullest] = bags
    .filter((bag) => bag.person_id === personId && !bag.inside)
    .sort((a, b) => inside(b.id) - inside(a.id));
  return fullest?.id ?? ALL_BAGS;
}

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
    tray: query.tray ?? null,
    pile: bag === ALL_BAGS ? null : (query.pile ?? null),
    view: view ?? (oldGroup || show !== "all" ? "list" : "open"),
    show,
    group:
      ROOM_GROUPS.find((one) => one === (query.group ?? oldGroup)) ?? "kind",
    sort: toPackingSort(query.sort),
    who: query.who ?? "all",
  };
}

/**
 * How the open bag is shown according to the address, which can ask for more
 * than the page was made for when that is a saved copy.
 */
export function inAddress(state: RoomState, address: URLSearchParams) {
  const query = Object.fromEntries(address);
  const asked = readRoom(query, [{ id: state.bag }]);
  const same = asked.bag === state.bag;
  return { ...asked, bag: state.bag, pile: same ? asked.pile : state.pile };
}

/** The address of a state. The usual choices are left out of it. */
export function roomQuery(state: RoomState): string {
  const query = new URLSearchParams();
  if (state.bag !== ALL_BAGS) query.set("bag", state.bag);
  if (state.tray && state.view === "open") query.set("tray", state.tray);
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

/** The bag that is looked at, open or as a tray: what is added goes in it. */
export const bagInView = ({ bag, tray }: Pick<RoomState, "bag" | "tray">) =>
  bag === ALL_BAGS ? tray : bag;

/** All bags first, then each one that goes by itself, in the order they stand. */
export function stopsOf(
  bags: BagOnTrip[],
  people: Person[],
): { id: string; name: string }[] {
  return [
    { id: ALL_BAGS, name: "All bags" },
    ...sortBags(standing(bags), people).map(({ id, name }) => ({ id, name })),
  ];
}
