/**
 * What kind of place a plan needs, read from its name: a ski lesson is at a
 * ski school, and wine tasting at a winery. The tags are what OpenStreetMap
 * calls such places.
 */
import type { ActivityCategory } from "@/lib/database.types";

export type PlaceKind = {
  key: string;
  says: RegExp;
  /** What to look for, as `key:value`. Leave out for one a stay has only. */
  tags: string[];
  /** Searched by these words when nothing has the tags. */
  orNamed?: string;
  /** How far away one is still worth going to. */
  km: number;
  /** A hotel often has one itself. */
  atHotel?: true;
  /** There are many, and which one is a matter of taste. */
  isTaste?: true;
};

const FAR = 40;
const NEAR = 25;
const TOWN = 12;

const words = (some: string) => new RegExp(`\\b(?:${some})\\b`, "i");

/** The first one that fits counts, so the closer readings come first. */
const KINDS: PlaceKind[] = [
  {
    key: "ski-rental",
    says: /\b(?:rent|return|rental)\b.*\b(?:skis?|snowboards?|ski boots)\b|\b(?:skis?|snowboards?|ski boots?)\s+(?:rentals?|shop|fitting|store)\b/i,
    tags: ["amenity:ski_rental", "shop:ski", "shop:sports"],
    km: NEAR,
  },
  {
    key: "ski",
    says: /\b(?:ski|skis|skiing|snowboard|snowboarding|lift tickets?)\b(?!\s*(?:movie|jacket|pants|clothes|gear))/i,
    tags: ["amenity:ski_school", "landuse:winter_sports"],
    orNamed: "ski resort",
    km: FAR,
  },
  {
    key: "skate",
    says: words("ice[ -]?skating|ice[ -]?skate|skating|ice rink|rink"),
    tags: ["leisure:ice_rink"],
    km: NEAR,
  },
  {
    key: "spa",
    says: words(
      "spa|spa day|massages?|facials?|sauna|hot tub|steam room|jacuzzi",
    ),
    tags: ["leisure:spa", "amenity:spa", "shop:massage", "leisure:sauna"],
    km: NEAR,
    atHotel: true,
  },
  {
    key: "pool",
    says: words("pool|swim|swimming"),
    tags: ["leisure:water_park", "leisure:swimming_pool"],
    km: NEAR,
    atHotel: true,
  },
  {
    key: "gym",
    says: words("gym|work ?out|yoga|pilates"),
    tags: ["leisure:fitness_centre"],
    km: TOWN,
    atHotel: true,
  },
  {
    key: "hair",
    says: words("hair ?cut|blow ?out|hair (?:appointment|salon)|barber"),
    tags: ["shop:hairdresser"],
    km: TOWN,
  },
  {
    key: "nails",
    says: words("manicure|pedicure|mani[ -]pedi|nails"),
    tags: ["shop:beauty"],
    km: TOWN,
  },
  {
    key: "museum",
    says: words("museums?"),
    tags: ["tourism:museum"],
    km: NEAR,
  },
  {
    key: "gallery",
    says: words("art gallery|galleries|gallery"),
    tags: ["tourism:gallery"],
    km: NEAR,
  },
  {
    key: "cinema",
    says: /\b(?:cinema|movie theat(?:er|re)|movies|see a movie)\b/i,
    tags: ["amenity:cinema"],
    km: NEAR,
  },
  {
    key: "theatre",
    says: words("theat(?:er|re)|musical|ballet|opera"),
    tags: ["amenity:theatre"],
    km: NEAR,
  },
  {
    key: "bowling",
    says: words("bowling"),
    tags: ["leisure:bowling_alley"],
    km: NEAR,
  },
  {
    key: "arcade",
    says: words("arcade"),
    tags: ["leisure:amusement_arcade"],
    km: NEAR,
  },
  {
    key: "escape",
    says: words("escape (?:room|game)"),
    tags: ["leisure:escape_game"],
    km: NEAR,
  },
  { key: "zoo", says: words("zoo"), tags: ["tourism:zoo"], km: FAR },
  {
    key: "aquarium",
    says: words("aquarium"),
    tags: ["tourism:aquarium"],
    km: FAR,
  },
  {
    key: "theme-park",
    says: words("(?:theme|amusement|water) park"),
    tags: ["tourism:theme_park", "leisure:water_park"],
    km: FAR,
  },
  {
    key: "brewery",
    says: words("brewery|breweries|beer tasting"),
    tags: ["craft:brewery"],
    km: NEAR,
  },
  {
    key: "winery",
    says: words("winery|wineries|vineyards?|wine tasting"),
    tags: ["craft:winery"],
    km: FAR,
  },
  {
    key: "distillery",
    says: words("distillery|distilleries|whiske?y tasting"),
    tags: ["craft:distillery"],
    km: FAR,
  },
  {
    key: "mini-golf",
    says: words("mini(?:ature)?[ -]?golf|putt[ -]putt"),
    tags: ["leisure:miniature_golf"],
    km: NEAR,
  },
  {
    key: "golf",
    says: words("golf|golfing|tee time"),
    tags: ["leisure:golf_course"],
    km: NEAR,
  },
  {
    key: "riding",
    says: words(
      "horse ?back(?: riding)?|horse riding|sleigh rides?|trail ride",
    ),
    tags: ["leisure:horse_riding"],
    km: FAR,
  },
  { key: "beach", says: words("beach"), tags: ["natural:beach"], km: NEAR },
  {
    key: "hike",
    says: words("hike|hiking|snowshoe(?:ing)?"),
    tags: ["highway:trailhead", "leisure:nature_reserve"],
    km: NEAR,
  },
  {
    key: "pharmacy",
    says: words("pharmacy|prescriptions?|drug ?store"),
    tags: ["amenity:pharmacy"],
    km: NEAR,
  },
  {
    key: "groceries",
    says: words("grocer(?:y|ies)|supermarket|grocery (?:run|shopping|store)"),
    tags: ["shop:supermarket"],
    km: NEAR,
  },
  {
    key: "books",
    says: words("book ?stores?|book ?shops?"),
    tags: ["shop:books"],
    km: NEAR,
  },
  {
    key: "market",
    says: words("farmers['’]? market|christmas market"),
    tags: ["amenity:marketplace"],
    km: NEAR,
  },
  {
    key: "ice-cream",
    says: words("ice cream|gelato"),
    tags: ["amenity:ice_cream"],
    km: TOWN,
    isTaste: true,
  },
  {
    key: "coffee",
    says: words("coffee|espresso|caf[eé]|hot chocolate"),
    tags: ["amenity:cafe"],
    km: TOWN,
    isTaste: true,
  },
  {
    key: "breakfast",
    says: words("breakfast|brunch"),
    tags: ["amenity:cafe", "amenity:restaurant"],
    km: TOWN,
    atHotel: true,
    isTaste: true,
  },
  {
    key: "drinks",
    says: words("drinks?|cocktails?|bar|pub|apr[eè]s(?:[ -]ski)?|nightcap"),
    tags: ["amenity:bar", "amenity:pub"],
    km: TOWN,
    isTaste: true,
  },
  {
    key: "meal",
    says: words("lunch|dinner|supper|restaurant|eat"),
    tags: ["amenity:restaurant"],
    km: TOWN,
    isTaste: true,
  },
];

/** Meals are about eating, whatever else the name says: "après ski drinks". */
const OF_FOOD = new Set([
  "ice-cream",
  "coffee",
  "breakfast",
  "drinks",
  "meal",
  "brewery",
  "winery",
  "distillery",
]);

export function placeKind(
  title: string,
  category: ActivityCategory,
): PlaceKind | null {
  if (category === "travel" || category === "lodging") return null;
  const isFood = category === "food";
  return (
    KINDS.find(
      ({ key, says }) => (!isFood || OF_FOOD.has(key)) && says.test(title),
    ) ?? null
  );
}

export const placeKindOf = (key: string): PlaceKind | null =>
  KINDS.find((kind) => kind.key === key) ?? null;
