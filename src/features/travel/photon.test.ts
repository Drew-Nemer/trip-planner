import { expect, it, vi } from "vitest";
import { placesNear, readFeatures, search } from "./photon";

vi.mock("server-only", () => ({}));

const feature = (properties: Record<string, string>) => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [-72.78, 44.53] },
  properties,
});

it("reads the places with a name, with a short address and the point", () => {
  const answer = {
    features: [
      feature({
        name: "Snow School",
        housenumber: "7416",
        street: "Hill Road",
        city: "Westford",
        state: "Vermont",
        country: "United States",
        countrycode: "US",
      }),
      feature({ street: "Hill Road", city: "Westford", countrycode: "US" }),
    ],
  };
  expect(readFeatures(answer)).toEqual([
    {
      name: "Snow School",
      address: "7416 Hill Road, Westford, Vermont",
      point: { lat: 44.53, lon: -72.78 },
    },
  ]);
  expect(readFeatures({})).toEqual([]);
});

it("asks for a kind around a point, and for a name", async () => {
  const asked: URL[] = [];
  vi.stubGlobal("fetch", async (url: URL) => {
    asked.push(url);
    return Response.json({ features: [] });
  });
  const near = { lat: 44.5, lon: -72.7 };
  await placesNear(["amenity:ski_school", "landuse:winter_sports"], near, 40);
  await search("Doc Ponds", near);
  vi.unstubAllGlobals();
  expect(asked[0].pathname).toBe("/reverse");
  expect(asked[0].searchParams.getAll("osm_tag")).toEqual([
    "amenity:ski_school",
    "landuse:winter_sports",
  ]);
  expect(asked[0].searchParams.get("radius")).toBe("40");
  expect(asked[1].pathname).toBe("/api");
  expect(asked[1].searchParams.get("q")).toBe("Doc Ponds");
});
