import { expect, it } from "vitest";
import { copyLabel, nameOfCopy } from "./copy-name";

it("knows an opened copy by its name", () => {
  expect(copyLabel(nameOfCopy("Our trips", "Dec 28"))).toBe("Copy from Dec 28");
});

it("knows a copy of a copy by the newest day", () => {
  const copy = nameOfCopy("Our trips", "Dec 27");
  expect(copyLabel(nameOfCopy(copy, "Dec 28"))).toBe("Copy from Dec 28");
});

it("takes one with a name of its own for an ordinary household", () => {
  expect(copyLabel("Our trips")).toBeNull();
  expect(copyLabel("")).toBeNull();
});
