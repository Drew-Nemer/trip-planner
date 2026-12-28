/**
 * Which kind of city a trip goes to, so that a weekend in Boston does not
 * open on the same picture as one in Rome. The pictures show no real city and
 * no landmark: a name only says which kind of street comes closest.
 */
export type CityKind = "old-town" | "harbor-city" | "brownstones" | "downtown";

const either = (words: string) => new RegExp(`\\b(?:${words})s?\\b`, "i");

type Clues = {
  /** Cities that look like this. Read only from the trip and its stops. */
  names: RegExp;
  /** Words that say so about any city, in a stop or in a plan. */
  words: RegExp;
};

// In order: of two kinds that are equally likely, the earlier wins.
const KINDS: [CityKind, Clues][] = [
  [
    "old-town",
    {
      names: either(
        "amsterdam|athens|barcelona|berlin|bologna|bordeaux|bruges|brussels|budapest|cologne|dubrovnik|edinburgh|florence|ghent|krakow|lyon|madrid|milan|munich|paris|porto|prague|quebec|rome|salzburg|seville|tallinn|toledo|turin|venice|verona|vienna|warsaw|zurich",
      ),
      words: either(
        "old town|old city|old quarter|historic cent(?:er|re)|cathedral|basilica|castle|palace|piazza|cobblestone|medieval|cloister",
      ),
    },
  ],
  [
    "harbor-city",
    {
      names: either(
        "annapolis|auckland|bergen|cape town|charleston|copenhagen|gothenburg|halifax|helsinki|istanbul|lisbon|liverpool|marseille|naples|newport|oslo|portland,? (?:me|maine)|portsmouth|san diego|san francisco|seattle|stockholm|sydney|vancouver",
      ),
      words: either(
        "harbor|harbour|waterfront|marina|wharf|pier|ferry|ferries|sailing|aquarium",
      ),
    },
  ],
  [
    "brownstones",
    {
      names: either(
        "baltimore|boston|brooklyn|dublin|georgetown|harlem|london|montreal|new orleans|philadelphia|philly|providence|savannah|washington,? d\\.?c",
      ),
      words: either(
        "brownstone|townhouse|row house|cafe|coffee|bakery|bakeries|brunch|bookstore|bookshop|boutique|flea market",
      ),
    },
  ],
  [
    "downtown",
    {
      names: either(
        "atlanta|austin|bangkok|chicago|dallas|denver|detroit|dubai|frankfurt|hong kong|houston|kuala lumpur|las vegas|los angeles|manhattan|minneapolis|nashville|(?<!upstate )new york|nyc|osaka|phoenix|pittsburgh|sao paulo|seoul|shanghai|singapore|tokyo|toronto",
      ),
      words: either(
        "downtown|midtown|skyscraper|financial district|observation deck|rooftop|broadway",
      ),
    },
  ],
];

/** "Café in Montréal" reads as "Cafe in Montreal". */
export const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "");

/** Whether a trip or a stop is named after a city in the lists above. */
export const isCity = (place: string) =>
  KINDS.some(([, { names }]) => names.test(plain(place)));

/**
 * The kind of city that suits, or null when nothing tells. The name of a place
 * counts as much as two plans, so one ferry does not turn Rome into a harbor.
 */
export function cityKindFor(
  places: readonly string[],
  plans: readonly string[],
): CityKind | null {
  let best: { kind: CityKind; count: number } | null = null;
  for (const [kind, { names, words }] of KINDS) {
    const named = places
      .map(plain)
      .filter((p) => names.test(p) || words.test(p));
    const said = plans.map(plain).filter((plan) => words.test(plan));
    const count = named.length * 2 + said.length;
    if (count > (best?.count ?? 0)) best = { kind, count };
  }
  return best?.kind ?? null;
}
