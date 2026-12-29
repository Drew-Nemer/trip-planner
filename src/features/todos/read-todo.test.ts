import { describe, expect, it } from "vitest";
import { readTodo } from "./read-todo";

const MONDAY = "2026-12-28";

describe("readTodo", () => {
  it.each([
    ["Call the hotel Friday", "Call the hotel", "2027-01-01"],
    ["Water the plants by Friday", "Water the plants", "2027-01-01"],
    ["Buy sunscreen by June 1", "Buy sunscreen", "2027-06-01"],
    ["Return the books, due Jan 4", "Return the books", "2027-01-04"],
    ["By tomorrow book the shuttle", "book the shuttle", "2026-12-29"],
    ["Pay by 1/5", "Pay", "2027-01-05"],
    ["Pay the rent 1/5", "Pay the rent", "2027-01-05"],
  ])("reads the day out of %j", (line, title, due) => {
    expect(readTodo(line, MONDAY)).toEqual({ title, due });
  });

  it.each([
    "Buy 1/2 gallon of milk",
    "Sun hat for Sam",
    "May need cash",
    "Drop off the dog",
    "Friday",
    "by Friday",
  ])("leaves %j as it is", (line) => {
    expect(readTodo(line, MONDAY)).toEqual({ title: line, due: null });
  });
});
