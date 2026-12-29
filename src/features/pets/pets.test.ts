import { describe, expect, it } from "vitest";
import type { Pet, PetCare, PetItem } from "@/lib/database.types";
import {
  layOutPetCare,
  nameList,
  notYetListed,
  parseThings,
  petProgress,
  petsStanding,
  sitterMessage,
  whoIsWhere,
} from "./care";
import { PET_KIND_VALUES, PET_KINDS } from "./kinds";

const pet = (name: string, rest: Partial<Pet> = {}): Pet =>
  ({
    id: name,
    name,
    kind: "cat",
    feeding: null,
    medication: null,
    vet: null,
    notes: null,
    ...rest,
  }) as Pet;
const item = (
  petId: string,
  name: string,
  list: PetItem["list"] = "sitter",
): PetItem =>
  ({ id: `${petId}-${list}-${name}`, pet_id: petId, name, list }) as PetItem;

const miso = pet("Miso", { feeding: "Half a cup, twice a day" });
const bun = pet("Bun", { kind: "rabbit" });
const items = [
  item("Miso", "Food"),
  item("Miso", "Litter"),
  item("Miso", "Carrier", "travel"),
  item("Bun", "Hay"),
  item("Bun", "Travel pen", "travel"),
];

describe("layOutPetCare", () => {
  it("gives a pet with nothing set a sitter and its sitter list", () => {
    const [view] = layOutPetCare([miso], items, [], []);
    expect(view.care).toBe("sitter");
    expect(view.things.map((thing) => thing.name)).toEqual(["Food", "Litter"]);
    expect(view.left).toBe(2);
  });

  it("swaps to the travel list when the pet comes along", () => {
    const [view] = layOutPetCare(
      [miso],
      items,
      [{ pet_id: "Miso", care: "along" }],
      [],
    );
    expect(view.list).toBe("travel");
    expect(view.things.map((thing) => thing.name)).toEqual(["Carrier"]);
  });

  it("brings a pet that usually comes along, unless this trip says otherwise", () => {
    const bold = { ...miso, usual_care: "along" as const };
    const careOn = (care: PetCare[]) =>
      layOutPetCare(
        [bold],
        items,
        care.map((one) => ({ pet_id: "Miso", care: one })),
        [],
      )[0].care;
    expect(careOn([])).toBe("along");
    expect(careOn(["sitter"])).toBe("sitter");
  });

  it("asks for nothing when the pet is not part of this trip", () => {
    const [view] = layOutPetCare(
      [miso],
      items,
      [{ pet_id: "Miso", care: "skip" }],
      [{ pet_item_id: "Miso-sitter-Food" }],
    );
    expect(view).toMatchObject({ list: null, things: [], left: 0 });
  });

  it("marks what this trip has ticked and counts what is left", () => {
    const views = layOutPetCare(
      [miso, bun],
      items,
      [],
      [{ pet_item_id: "Miso-sitter-Food" }, { pet_item_id: "Bun-sitter-Hay" }],
    );
    expect(views.map((view) => view.left)).toEqual([1, 0]);
    expect(petProgress(views)).toEqual({ ready: 2, total: 3, done: false });
  });

  it("is not done while there is nothing listed", () => {
    expect(petProgress(layOutPetCare([miso], [], [], []))).toEqual({
      ready: 0,
      total: 0,
      done: false,
    });
  });
});

describe("whoIsWhere", () => {
  it("names who is with a sitter and who comes along", () => {
    const views = layOutPetCare(
      [miso, bun, pet("Rex", { kind: "dog" })],
      [],
      [{ pet_id: "Rex", care: "along" }],
      [],
    );
    expect(whoIsWhere(views)).toBe(
      "Miso and Bun with a sitter · Rex coming along",
    );
  });

  it("says so when no pet needs anything", () => {
    const views = layOutPetCare(
      [miso],
      [],
      [{ pet_id: "Miso", care: "skip" }],
      [],
    );
    expect(whoIsWhere(views)).toBe("Nobody needs looking after");
  });

  it("lists three names with commas", () => {
    expect(nameList(["Miso", "Bun", "Pip"])).toBe("Miso, Bun and Pip");
  });
});

describe("parseThings", () => {
  it("splits what was typed and keeps amounts in the words", () => {
    expect(parseThings("hay, 6 cans of food; treats\nlitter")).toEqual([
      "Hay",
      "6 cans of food",
      "Treats",
      "Litter",
    ]);
  });

  it("drops blanks and repeats", () => {
    expect(parseThings("Hay, , hay,")).toEqual(["Hay"]);
  });
});

describe("notYetListed", () => {
  it("leaves out what is already there, whatever the capitals", () => {
    expect(notYetListed(["Food", "Litter"], ["food "])).toEqual(["Litter"]);
  });
});

describe("sitterMessage", () => {
  const trip = { start: "2027-01-01", end: "2027-01-03" };

  it("holds the dates, each pet's notes and list, then the house notes", () => {
    const pets = layOutPetCare([miso, bun], items, [], []);
    expect(
      sitterMessage({ ...trip, pets, houseNotes: " Spare key with Sam. " }),
    ).toBe(
      [
        "Pet care",
        "Away Fri, Jan 1 to Sun, Jan 3",
        "",
        "MISO (cat)",
        "Feeding: Half a cup, twice a day",
        "What Miso needs:",
        "- Food",
        "- Litter",
        "",
        "BUN (rabbit)",
        "What Bun needs:",
        "- Hay",
        "",
        "AROUND THE HOUSE",
        "Spare key with Sam.",
      ].join("\n"),
    );
  });

  it("leaves out pets that come along or need nothing", () => {
    const pets = layOutPetCare(
      [miso, bun],
      items,
      [{ pet_id: "Bun", care: "along" }],
      [],
    );
    const message = sitterMessage({ ...trip, pets, houseNotes: null });
    expect(message).toContain("MISO");
    expect(message).not.toContain("BUN");
    expect(message).not.toContain("AROUND THE HOUSE");
  });

  it("is nothing when no pet stays with a sitter", () => {
    const pets = layOutPetCare(
      [miso],
      items,
      [{ pet_id: "Miso", care: "along" }],
      [],
    );
    expect(sitterMessage({ ...trip, pets, houseNotes: "Key" })).toBeNull();
  });
});

describe("starter lists", () => {
  it("fit the database's limit and never repeat a thing", () => {
    for (const kind of PET_KIND_VALUES) {
      for (const list of ["sitter", "travel"] as const) {
        const names = PET_KINDS[kind].starter[list];
        expect(new Set(names.map((name) => name.toLowerCase())).size).toBe(
          names.length,
        );
        expect(names.every((name) => name.length <= 120)).toBe(true);
      }
    }
  });
});

describe("switching pets off", () => {
  const on = { pets_on: true };
  const off = { pets_on: false };

  it("shows pets while the household and the trip both have them on", () => {
    expect(petsStanding(on, on)).toBe("on");
  });

  it("leaves them out of one trip", () => {
    expect(petsStanding(on, off)).toBe("trip-off");
  });

  it("gives the household's switch as the reason when both are off", () => {
    expect(petsStanding(off, on)).toBe("household-off");
    expect(petsStanding(off, off)).toBe("household-off");
  });
});
