import { describe, expect, it } from "vitest";
import { asMatches, type Found } from "./match";

const found = (fields: Partial<Found>): Found => ({
  lat: "44.4654",
  lon: "-72.6874",
  ...fields,
});
const stowe = {
  town: "Stowe",
  county: "Lamoille County",
  state: "Vermont",
  "ISO3166-2-lvl4": "US-VT",
  postcode: "05672",
  country: "United States",
  country_code: "us",
};

describe("places to pick from", () => {
  it("says a place by its name and a short address", () => {
    const [match] = asMatches([
      found({
        name: "Hen House",
        address: { ...stowe, house_number: "16", road: "Main Street" },
      }),
    ]);
    expect(match).toEqual({
      name: "Hen House",
      address: "16 Main Street, Stowe, VT",
      point: { lat: 44.4654, lon: -72.6874 },
    });
  });

  it("calls an address without a name by its street", () => {
    const [match] = asMatches([
      found({
        name: "",
        address: { ...stowe, house_number: "16", road: "Main Street" },
      }),
    ]);
    expect(match.name).toBe("16 Main Street");
  });

  it("writes an address abroad as they do there, with the country", () => {
    const [match] = asMatches([
      found({
        name: "",
        address: {
          road: "Via Roma",
          house_number: "5",
          city: "Rome",
          state: "Lazio",
          country: "Italy",
          country_code: "it",
        },
      }),
    ]);
    expect(match).toMatchObject({
      name: "Via Roma 5",
      address: "Via Roma 5, Rome, Italy",
    });
  });

  it("takes a town for its own address", () => {
    expect(
      asMatches([found({ name: "Stowe", address: stowe })])[0],
    ).toMatchObject({ name: "Stowe", address: "Stowe, VT" });
  });

  it("offers a street in pieces once, and nothing without a spot", () => {
    const piece = found({
      name: "Main Street",
      address: { ...stowe, road: "Main Street" },
    });
    expect(asMatches([piece, { ...piece, lat: "44.47" }])).toHaveLength(1);
    expect(asMatches([{ ...piece, lat: "", lon: "x" }])).toEqual([]);
    expect(asMatches([found({})])).toEqual([]);
  });
});
