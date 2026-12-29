import { describe, expect, test } from "vitest";
import type { Person } from "@/lib/database.types";
import { marksIn, ownerMarks } from "./owners";

const person = (name: string) => ({ id: name, name }) as Person;
const letters = (names: string[]) =>
  [...ownerMarks(names.map(person)).values()].map((mark) => mark.letters);

describe("ownerMarks", () => {
  test("one letter each, or two where they start the same", () => {
    expect(letters(["Ava", "Ben"])).toEqual(["A", "B"]);
    expect(letters(["Ava", "ben", "Bea"])).toEqual(["A", "Be", "Be"]);
    expect(letters([" anna", "Ada"])).toEqual(["An", "Ad"]);
  });
});

describe("marksIn", () => {
  const people = [person("Ava"), person("Ben")];

  test("only says whose things are in a bag that is shared", () => {
    expect(marksIn({ person_id: null }, people).size).toBe(2);
    expect(marksIn({ person_id: "Ava" }, people).size).toBe(0);
    expect(marksIn({ person_id: null }, [person("Ava")]).size).toBe(0);
  });
});
