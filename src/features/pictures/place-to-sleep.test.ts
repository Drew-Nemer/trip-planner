import { describe, expect, it } from "vitest";
import hotel from "./buildings/hotel.webp";
import house from "./buildings/house.webp";
import lodge from "./buildings/lodge.webp";
import { placeToSleep } from "./place-to-sleep";

describe("placeToSleep", () => {
  it("goes by the name of the stay, or of the way back to it", () => {
    expect(placeToSleep({ title: "Hotel by the market" })).toBe(hotel);
    expect(placeToSleep({ title: "Trapp Family Lodge" })).toBe(lodge);
    expect(placeToSleep({ title: "Back to the lodge" })).toBe(lodge);
  });

  it("reads the address when the name only says to check in", () => {
    expect(
      placeToSleep({ title: "Check in", location: "Harbor Hotel, Pine St" }),
    ).toBe(hotel);
  });

  it("is a house for home and for anything else", () => {
    expect(placeToSleep({ title: "Home" })).toBe(house);
    expect(placeToSleep({ title: "Mia’s place" })).toBe(house);
  });
});
