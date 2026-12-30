import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { countryOf, getRouteForecast, getSkyPlace } from "./forecast";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: () => {} }));

// What the weather service really answered on December 28, 2026, shortened.
const us = { country: "United States", country_code: "US" };
const town = (
  name: string,
  admin1: string,
  timezone: string,
  population = 0,
) => ({
  ...us,
  name,
  admin1,
  timezone,
  population,
  feature_code: "PPL",
  latitude: 40,
  longitude: -80,
});
const KNOWN: Record<string, object[]> = {
  Vermont: [town("Vermont", "Illinois", "America/Chicago", 646)],
  Stowe: [
    town("Stowe", "Pennsylvania", "America/New_York", 3695),
    town("Stowe", "Vermont", "America/New_York", 4314),
  ],
  Stratton: [town("Stratton", "Colorado", "America/Denver", 659)],
  "New York": [town("New York", "New York", "America/New_York", 8_804_190)],
  Georgia: [
    {
      name: "Georgia",
      feature_code: "PCLI",
      country: "Georgia",
      country_code: "GE",
      timezone: "Asia/Tbilisi",
    },
  ],
  Italy: [
    {
      name: "Italy",
      feature_code: "PCLI",
      country: "Italy",
      country_code: "IT",
      timezone: "Europe/Rome",
      population: 58_915_656,
      latitude: 42.8,
      longitude: 12.8,
    },
    town("Italy", "Texas", "America/Chicago", 1897),
  ],
};

const day = new Date().toISOString().slice(0, 10);

beforeEach(() => {
  vi.stubGlobal("fetch", async (url: URL) => {
    if (url.hostname.startsWith("geocoding"))
      return Response.json({
        results: KNOWN[url.searchParams.get("name") ?? ""],
      });
    return Response.json({
      daily: {
        time: [day],
        weather_code: [71],
        temperature_2m_max: [30.6],
        temperature_2m_min: [12.2],
        precipitation_probability_max: [40],
      },
      hourly: {
        time: [],
        temperature_2m: [],
        precipitation_probability: [],
        weather_code: [],
      },
    });
  });
});
afterEach(() => vi.unstubAllGlobals());

const weatherFor = async (place: string) =>
  (await getRouteForecast([{ place, from: day, to: day }]))?.place ?? null;

test.each([
  ["Stowe, Vermont", "Stowe, Vermont"],
  ["Stowe VT", "Stowe, Vermont"],
  ["New York", "New York, New York"],
])("%s has the weather of %s", async (typed, place) => {
  expect(await weatherFor(typed)).toBe(place);
});

test.each([
  "Vermont",
  "Georgia",
  "Italy",
  "Stratton, VT",
  "",
])("'%s' has no weather, instead of that of another place", async (typed) =>
  expect(await weatherFor(typed)).toBeNull());

test("a state and an unknown town in it keep the clock of that state", async () => {
  for (const typed of ["Vermont", "Stratton, VT", "Georgia"])
    expect(await getSkyPlace(typed)).toMatchObject({
      timezone: "America/New_York",
    });
  expect(await getSkyPlace("Italy")).toMatchObject({ timezone: "Europe/Rome" });
});

test("a state is in its own country, not in the one of the same name", async () => {
  expect(await countryOf("Georgia")).toBe("US");
  expect(await countryOf("Italy")).toBe("IT");
  expect(await countryOf("Stowe")).toBeNull();
});

test("the evening keeps its weather while the server's clock says tomorrow", async () => {
  // Friday, January 1, 8 PM in New York.
  vi.useFakeTimers({ now: new Date("2027-01-02T01:00:00Z"), toFake: ["Date"] });
  const asked: string[] = [];
  const answer = fetch;
  vi.stubGlobal("fetch", async (url: URL) => {
    const from = url.searchParams.get("start_date");
    if (from) asked.push(`${from} to ${url.searchParams.get("end_date")}`);
    return answer(url);
  });
  await getRouteForecast([
    { place: "Stowe VT", from: "2027-01-01", to: "2027-01-03" },
  ]);
  vi.useRealTimers();
  expect(asked).toEqual(["2027-01-01 to 2027-01-03"]);
});
