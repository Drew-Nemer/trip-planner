import { describe, expect, test } from "vitest";
import { ALL_BAGS, type RoomState, readRoom, roomQuery } from "./state";

const BAGS = [{ id: "carry-on" }, { id: "tote" }];
const PLAIN: RoomState = {
  bag: ALL_BAGS,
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
    { show: "left" },
    { view: "list", group: "person", sort: "name", who: "ava", show: "packed" },
  ])("%o reads back the same", (change) => {
    const state = { ...PLAIN, ...change };
    const query = Object.fromEntries(new URLSearchParams(roomQuery(state)));
    expect(readRoom(query, BAGS)).toEqual(state);
  });
});
