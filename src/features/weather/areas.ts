import type { SkyPlace } from "@/features/sky/sun";
import { plain, SHORT } from "./regions";

/**
 * A state, province or region: too large for one forecast. Its middle is good
 * enough for daylight and the time zone, never for a temperature.
 */
export type Area = SkyPlace & { name: string; country: string };

const EAST = "America/New_York";
const CENTRAL = "America/Chicago";
const MOUNTAIN = "America/Denver";
const WEST = "America/Los_Angeles";

type Row = [name: string, lat: number, lon: number, zone: string];

/**
 * New York and Washington are left out: alone, those are the cities. Where a
 * state has two time zones, this is the one most of it keeps.
 */
const STATES: Row[] = [
  ["Alabama", 32.8, -86.8, CENTRAL],
  ["Alaska", 61.2, -149.9, "America/Anchorage"],
  ["Arizona", 34.2, -111.7, "America/Phoenix"],
  ["Arkansas", 34.8, -92.4, CENTRAL],
  ["California", 36.8, -119.8, WEST],
  ["Colorado", 39.0, -105.5, MOUNTAIN],
  ["Connecticut", 41.6, -72.7, EAST],
  ["Delaware", 39.0, -75.5, EAST],
  ["Florida", 28.1, -81.8, EAST],
  ["Georgia", 32.7, -83.4, EAST],
  ["Hawaii", 20.8, -156.9, "Pacific/Honolulu"],
  ["Idaho", 44.1, -114.6, "America/Boise"],
  ["Illinois", 40.0, -89.2, CENTRAL],
  ["Indiana", 39.9, -86.3, "America/Indiana/Indianapolis"],
  ["Iowa", 42.0, -93.5, CENTRAL],
  ["Kansas", 38.5, -98.4, CENTRAL],
  ["Kentucky", 37.8, -85.3, EAST],
  ["Louisiana", 31.0, -92.0, CENTRAL],
  ["Maine", 45.3, -69.2, EAST],
  ["Maryland", 39.0, -76.8, EAST],
  ["Massachusetts", 42.3, -71.8, EAST],
  ["Michigan", 43.8, -84.8, "America/Detroit"],
  ["Minnesota", 46.0, -94.4, CENTRAL],
  ["Mississippi", 32.7, -89.7, CENTRAL],
  ["Missouri", 38.4, -92.5, CENTRAL],
  ["Montana", 47.0, -109.6, MOUNTAIN],
  ["Nebraska", 41.5, -99.8, CENTRAL],
  ["Nevada", 38.8, -116.4, WEST],
  ["New Hampshire", 43.7, -71.6, EAST],
  ["New Jersey", 40.2, -74.7, EAST],
  ["New Mexico", 34.4, -106.1, MOUNTAIN],
  ["North Carolina", 35.6, -79.4, EAST],
  ["North Dakota", 47.5, -100.5, CENTRAL],
  ["Ohio", 40.4, -82.8, EAST],
  ["Oklahoma", 35.6, -97.5, CENTRAL],
  ["Oregon", 44.0, -120.6, WEST],
  ["Pennsylvania", 40.9, -77.8, EAST],
  ["Rhode Island", 41.7, -71.5, EAST],
  ["South Carolina", 33.9, -80.9, EAST],
  ["South Dakota", 44.4, -100.2, CENTRAL],
  ["Tennessee", 35.9, -86.4, CENTRAL],
  ["Texas", 31.5, -99.3, CENTRAL],
  ["Utah", 39.3, -111.7, MOUNTAIN],
  ["Vermont", 44.1, -72.7, EAST],
  ["Virginia", 37.5, -78.9, EAST],
  ["West Virginia", 38.6, -80.6, EAST],
  ["Wisconsin", 44.6, -89.9, CENTRAL],
  ["Wyoming", 43.0, -107.6, MOUNTAIN],
  ["New England", 43.9, -71.8, EAST],
  // Only when the state is said: "Upstate New York", "Washington State".
  ["Upstate New York", 42.9, -75.5, EAST],
  ["Washington State", 47.4, -120.4, WEST],
];

const PROVINCES: Row[] = [
  ["Alberta", 53.0, -114.5, "America/Edmonton"],
  ["British Columbia", 50.7, -121.9, "America/Vancouver"],
  ["Manitoba", 50.5, -98.0, "America/Winnipeg"],
  ["New Brunswick", 46.5, -66.4, "America/Moncton"],
  ["Newfoundland and Labrador", 48.7, -55.7, "America/St_Johns"],
  ["Newfoundland", 48.7, -55.7, "America/St_Johns"],
  ["Nova Scotia", 45.0, -63.0, "America/Halifax"],
  ["Ontario", 44.5, -79.5, "America/Toronto"],
  ["Prince Edward Island", 46.4, -63.3, "America/Halifax"],
  ["Saskatchewan", 51.5, -105.5, "America/Regina"],
  ["Yukon", 61.5, -135.0, "America/Whitehorse"],
  ["Northwest Territories", 62.5, -114.4, "America/Yellowknife"],
  ["Nunavut", 63.7, -68.5, "America/Iqaluit"],
];

/** Regions elsewhere that people name as where they are going. */
const REGIONS: [country: string, ...Row][] = [
  ["GB", "England", 52.6, -1.5, "Europe/London"],
  ["GB", "Scotland", 56.8, -4.2, "Europe/London"],
  ["GB", "Wales", 52.3, -3.7, "Europe/London"],
  ["GB", "Northern Ireland", 54.6, -6.7, "Europe/London"],
  ["GB", "Cornwall", 50.4, -4.9, "Europe/London"],
  ["IT", "Tuscany", 43.4, 11.1, "Europe/Rome"],
  ["IT", "Umbria", 42.9, 12.6, "Europe/Rome"],
  ["IT", "Sicily", 37.6, 14.1, "Europe/Rome"],
  ["IT", "Sardinia", 40.1, 9.1, "Europe/Rome"],
  ["FR", "Provence", 43.9, 5.8, "Europe/Paris"],
  ["FR", "Normandy", 49.1, 0.1, "Europe/Paris"],
  ["FR", "Brittany", 48.2, -2.9, "Europe/Paris"],
  ["ES", "Andalusia", 37.5, -4.7, "Europe/Madrid"],
  ["ES", "Catalonia", 41.8, 1.5, "Europe/Madrid"],
  ["DE", "Bavaria", 48.9, 11.4, "Europe/Berlin"],
  ["ID", "Bali", -8.4, 115.1, "Asia/Makassar"],
];

const AREAS = new Map<string, Area>();
const addArea = (country: string, [name, latitude, longitude, zone]: Row) =>
  AREAS.set(plain(name), {
    name,
    country,
    latitude,
    longitude,
    timezone: zone,
  });
for (const row of STATES) addArea("US", row);
for (const row of PROVINCES) addArea("CA", row);
for (const [country, ...row] of REGIONS) addArea(country, row);

/** "Northern Vermont" and "the state of Vermont" are still all of Vermont. */
const PART_OF =
  /^(?:the )?(?:(?:state|province) of |(?:north|south|east|west|central|northern|southern|eastern|western|rural) )/;

function namedArea(words: string): Area | null {
  const said = plain(words).replace(/^the /, "");
  const short = /^[A-Z]{2,3}$/.test(words.trim())
    ? SHORT[words.trim()]
    : undefined;
  return (
    AREAS.get(said) ??
    AREAS.get(said.replace(PART_OF, "")) ??
    (short ? AREAS.get(plain(short)) : undefined) ??
    null
  );
}

const COUNTRY_WORDS: Record<string, string[]> = {
  US: [
    "us",
    "usa",
    "u.s.",
    "u.s.a.",
    "united states",
    "america",
    "new england",
  ],
  CA: ["ca", "canada"],
  GB: ["gb", "uk", "united kingdom", "great britain"],
  IT: ["italy"],
  FR: ["france"],
  ES: ["spain"],
  DE: ["germany"],
  ID: ["indonesia"],
};

/** What someone typed as where they go, taken apart. */
export type Destination = {
  name: string;
  /** What it lies in, as typed: "VT", "portugal". Empty when not said. */
  within: string;
  /** Set when it is a whole state or region, not a town. */
  area: Area | null;
};

/**
 * "Lisbon, Portugal" is the place "Lisbon" in "Portugal". "Stowe Vermont" is
 * "Stowe, Vermont" without the comma. "Vermont" is no town at all: the towns
 * of that name are tiny ones in other states.
 */
export function readDestination(typed: string): Destination {
  const [name, ...rest] = typed
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (!name) return { name: "", within: "", area: null };
  const within = rest.join(" ");
  const area = namedArea(name);
  if (area && isIn(area, within)) return { name, within, area };
  if (within) return { name, within, area: null };
  return { ...(withoutComma(name) ?? { name, within: "" }), area: null };
}

const isIn = (area: Area, within: string) =>
  within === "" || !!COUNTRY_WORDS[area.country]?.includes(plain(within));

/** Towns whose own name ends like a state: "Fort Washington". */
const PART_OF_NAME =
  /^(?:port|fort|lake|mount|mt|new|baja|east|west|north|south)$/i;

function withoutComma(
  typed: string,
): Pick<Destination, "name" | "within"> | null {
  const words = typed.split(/\s+/);
  // The longest ending first, so West Virginia is not Virginia.
  for (let from = Math.max(1, words.length - 4); from < words.length; from++) {
    const town = words.slice(0, from).join(" ");
    const ending = words.slice(from).join(" ");
    const isState =
      plain(ending) === "new york" ||
      plain(ending) === "washington" ||
      namedArea(ending) !== null ||
      /^(?:NY|WA|DC|QC)$/.test(ending);
    if (isState && !PART_OF_NAME.test(town))
      return { name: town, within: ending };
  }
  return null;
}

/** The state or region a town was said to be in: "VT", "Provence". */
export const areaAround = (within: string): Area | null => namedArea(within);
