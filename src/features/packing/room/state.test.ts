import { describe, expect, test } from "vitest";
import {
  ALL_BAGS,
  bagFor,
  bagInView,
  inAddress,
  type RoomState,
  readRoom,
  roomQuery,
} from "./state";

const BAGS = [{ id: "carry-on" }, { id: "tote" }];
const PLAIN: RoomState = {
  bag: ALL_BAGS,
  tray: null,
  pile: null,
  view: "open",
  show: "all",
  group: "kind",
  sort: "left",
  who: "all",
};

describe("readRoom", () => {
  test("Packing opens on all the bags", () => {
    expect(readRoom({}, BAGS)).toEqual(PLAIN);
  });

  test("a bag that is not coming is not opened", () => {
    expect(readRoom({ bag: "tote" }, BAGS).bag).toBe("tote");
    expect(readRoom({ bag: "gone" }, BAGS).bag).toBe(ALL_BAGS);
  });

  test("older links open the list they meant", () => {
    expect(readRoom({ by: "bag" }, BAGS)).toMatchObject({
      view: "list",
      group: "bag",
    });
    expect(readRoom({ view: "people" }, BAGS)).toMatchObject({
      view: "list",
      group: "person",
    });
    expect(readRoom({ packed: "hide" }, BAGS)).toMatchObject({
      view: "list",
      show: "left",
    });
    expect(readRoom({ show: "left" }, BAGS).view).toBe("list");
  });

  test("words it does not know mean the usual", () => {
    expect(
      readRoom({ view: "grid", show: "x", sort: "y", group: "z" }, BAGS),
    ).toEqual(PLAIN);
  });
});

describe("roomQuery", () => {
  test("the usual way has a plain address", () => {
    expect(roomQuery(PLAIN)).toBe("");
  });

  test.each<Partial<RoomState>>([
    { bag: "tote" },
    { bag: "tote", view: "looks" },
    { tray: "tote" },
    { bag: "carry-on", tray: "tote" },
    { show: "left" },
    { view: "list", group: "person", sort: "name", who: "ava", show: "packed" },
  ])("%o reads back the same", (change) => {
    const state = { ...PLAIN, ...change };
    const query = Object.fromEntries(new URLSearchParams(roomQuery(state)));
    expect(readRoom(query, BAGS)).toEqual(state);
  });
});

describe("a bag that is looked into", () => {
  test("is forgotten in the list, which has no tray", () => {
    expect(roomQuery({ ...PLAIN, tray: "tote", view: "list" })).toBe(
      "?view=list",
    );
  });

  test("gets what is added, unless another bag is open", () => {
    expect(bagInView(PLAIN)).toBeNull();
    expect(bagInView({ bag: ALL_BAGS, tray: "tote" })).toBe("tote");
    expect(bagInView({ bag: "carry-on", tray: "tote" })).toBe("carry-on");
  });
});

describe("inAddress", () => {
  const read = (state: RoomState, address: string) =>
    inAddress(state, new URLSearchParams(address));

  test("changes nothing on the page the address was answered with", () => {
    const tote = { ...PLAIN, bag: "tote", pile: "coats" };
    expect(read(PLAIN, "")).toEqual(PLAIN);
    expect(read(tote, roomQuery(tote))).toEqual(tote);
    // "for" picked the bag, and only the page knows which.
    expect(read({ ...PLAIN, bag: "tote" }, "for=ava")).toEqual({
      ...PLAIN,
      bag: "tote",
    });
  });

  test("shows a saved copy the way that was asked for", () => {
    expect(read(PLAIN, "view=list&show=left&who=ava")).toEqual({
      ...PLAIN,
      view: "list",
      show: "left",
      who: "ava",
    });
    // The copy is of another bag, so its piles are not the ones meant.
    expect(read(PLAIN, "bag=tote&pile=coats&view=looks")).toEqual({
      ...PLAIN,
      view: "looks",
    });
  });
});

describe("bagFor", () => {
  const bags = [
    { id: "backpack", person_id: "sam", inside: null },
    { id: "cube", person_id: "sam", inside: "suitcase" },
    { id: "suitcase", person_id: "sam", inside: null },
    { id: "tote", person_id: "maya", inside: null },
    { id: "cooler", person_id: null, inside: null },
  ];
  const items = [
    { bag_id: "suitcase" },
    { bag_id: "cube" },
    { bag_id: "cube" },
    { bag_id: "backpack" },
    { bag_id: "backpack" },
    { bag_id: null },
  ];

  test("opens the fullest of someone's own bags, with what is in its small ones", () => {
    expect(bagFor("sam", bags, items)).toBe("suitcase");
    expect(bagFor("maya", bags, items)).toBe("tote");
  });

  test("opens all the bags for someone without one", () => {
    expect(bagFor("ava", bags, items)).toBe(ALL_BAGS);
  });
});
