import { expect, test } from "vitest";
import { ideasSaid, PLACES, sayingIdeas } from "./came-as-ideas";

const read = (href: string) =>
  ideasSaid(new URL(href, "https://app.test").searchParams.get(PLACES));

test("a new trip opens saying how many places wait in Ideas", () => {
  expect(read(sayingIdeas("/packing", 2))).toBe("2 places are in Ideas");
  expect(read(sayingIdeas("/board?days=all", 1))).toBe("1 place is in Ideas");
});

test("the address keeps what else it says", () => {
  expect(sayingIdeas("/board?days=all", 3)).toBe("/board?days=all&places=3");
});

test("nothing is said without any", () => {
  expect(sayingIdeas("/packing", 0)).toBe("/packing");
  expect(read("/packing")).toBeNull();
});

test("an address somebody made up says nothing", () => {
  for (const count of ["0", "-1", "two", "2.5", "99999", ""]) {
    expect(ideasSaid(count)).toBeNull();
  }
});
