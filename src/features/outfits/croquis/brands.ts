/**
 * Brand names in a piece's name. A brand is kept as words and never drawn:
 * no logos, ever. It is taken out before the name is read for colour and cut,
 * so "Old Navy tee" is not a navy tee and "J.Crew blouse" has no crew neck.
 *
 * A few brands are also a kind of thing ("Docs", "Uggs", "Ray-Bans"). When
 * the rest of the name does not say what the piece is, those words stand in.
 */

import type { GarmentSlot } from "@/lib/database.types";

type Brand = {
  /** Matched against the name in lower case. */
  words: string;
  name: string;
  /** What the brand alone means, and the slot where it means that. */
  means?: [slot: GarmentSlot, words: string];
};

/** Shoes, bags and jewellery. */
const SHOES_AND_BAGS: Brand[] = [
  // Shoes
  {
    words:
      "dr\\.? ?martens|doc martens|(?<!(?:travel|trip|insurance|medical|legal|work|important|google|car) )docs",
    name: "Dr. Martens",
    means: ["shoes", "combat boot"],
  },
  { words: "uggs?", name: "UGG", means: ["shoes", "shearling snow boot"] },
  {
    words: "timberlands?|timbs",
    name: "Timberland",
    means: ["shoes", "work boot"],
  },
  {
    words: "blundstones?|blunnies",
    name: "Blundstone",
    means: ["shoes", "chelsea boot"],
  },
  { words: "sorels?", name: "Sorel", means: ["shoes", "snow boot"] },
  {
    words: "hunters?(?! green)",
    name: "Hunter",
    means: ["shoes", "rain boot"],
  },
  {
    words: "birkenstocks?|birks",
    name: "Birkenstock",
    means: ["shoes", "sandal"],
  },
  { words: "crocs", name: "Crocs", means: ["shoes", "clog"] },
  { words: "tevas?", name: "Teva", means: ["shoes", "sandal"] },
  { words: "chacos?", name: "Chaco", means: ["shoes", "sandal"] },
  {
    words: "converse|chuck taylors?|chucks",
    name: "Converse",
    means: ["shoes", "high-top sneaker"],
  },
  { words: "vans", name: "Vans", means: ["shoes", "sneaker"] },
  { words: "nikes?", name: "Nike", means: ["shoes", "sneaker"] },
  {
    words: "air force (?:1|one)s?|af ?1s?",
    name: "Nike",
    means: ["shoes", "sneaker"],
  },
  {
    words: "(?:air )?jordans?(?: \\d{1,2}s?)?",
    name: "Jordan",
    means: ["shoes", "high-top sneaker"],
  },
  { words: "air max(?:es)?", name: "Nike", means: ["shoes", "sneaker"] },
  { words: "dunks", name: "Nike", means: ["shoes", "sneaker"] },
  { words: "yeezys?", name: "Yeezy", means: ["shoes", "sneaker"] },
  { words: "on clouds?", name: "On", means: ["shoes", "sneaker"] },
  { words: "keds", name: "Keds", means: ["shoes", "sneaker"] },
  { words: "bearpaws?", name: "Bearpaw", means: ["shoes", "snow boot"] },
  { words: "ariats?", name: "Ariat", means: ["shoes", "cowboy boot"] },
  { words: "tecovas", name: "Tecovas", means: ["shoes", "cowboy boot"] },
  { words: "adidas", name: "Adidas", means: ["shoes", "sneaker"] },
  { words: "sambas?", name: "Adidas", means: ["shoes", "sneaker"] },
  {
    words: "new balances?(?: \\d{3,4}s?)?",
    name: "New Balance",
    means: ["shoes", "sneaker"],
  },
  { words: "hokas?", name: "Hoka", means: ["shoes", "sneaker"] },
  { words: "asics", name: "Asics", means: ["shoes", "sneaker"] },
  { words: "pumas?", name: "Puma", means: ["shoes", "sneaker"] },
  { words: "reeboks?", name: "Reebok", means: ["shoes", "sneaker"] },
  { words: "brooks", name: "Brooks", means: ["shoes", "sneaker"] },
  { words: "sauconys?", name: "Saucony", means: ["shoes", "sneaker"] },
  { words: "skechers", name: "Skechers", means: ["shoes", "sneaker"] },
  { words: "allbirds", name: "Allbirds", means: ["shoes", "sneaker"] },
  { words: "vejas?", name: "Veja", means: ["shoes", "sneaker"] },
  { words: "golden goose", name: "Golden Goose", means: ["shoes", "sneaker"] },
  { words: "louboutins?", name: "Louboutin", means: ["shoes", "heel"] },
  { words: "jimmy choos?", name: "Jimmy Choo", means: ["shoes", "heel"] },
  {
    words: "manolos?( blahniks?)?",
    name: "Manolo Blahnik",
    means: ["shoes", "heel"],
  },
  {
    words: "stuart weitzmans?",
    name: "Stuart Weitzman",
    means: ["shoes", "boot"],
  },
  { words: "steve maddens?", name: "Steve Madden", means: ["shoes", "heel"] },
  { words: "sam edelmans?", name: "Sam Edelman", means: ["shoes", "heel"] },
  { words: "nine west", name: "Nine West", means: ["shoes", "heel"] },
  { words: "aldos?", name: "Aldo", means: ["shoes", "heel"] },
  { words: "cole haans?", name: "Cole Haan", means: ["shoes", "loafer"] },
  { words: "jessica simpson", name: "Jessica Simpson" },
  { words: "vince camuto", name: "Vince Camuto" },
  { words: "jeffrey campbell", name: "Jeffrey Campbell" },
  { words: "red wings?", name: "Red Wing", means: ["shoes", "work boot"] },
  { words: "sperrys?", name: "Sperry", means: ["shoes", "boat shoe"] },
  // Bags and jewellery
  { words: "longchamp", name: "Longchamp", means: ["bag", "tote"] },
  {
    words: "fj[aä]llr[aä]ven|k[aå]nken",
    name: "Fjällräven",
    means: ["bag", "backpack"],
  },
  { words: "herschel", name: "Herschel", means: ["bag", "backpack"] },
  { words: "telfar", name: "Telfar", means: ["bag", "tote"] },
  { words: "louis vuitton|\\blv\\b", name: "Louis Vuitton" },
  { words: "gucci", name: "Gucci" },
  { words: "prada", name: "Prada" },
  { words: "chanel", name: "Chanel" },
  { words: "dior", name: "Dior" },
  { words: "herm[eè]s", name: "Hermès" },
  { words: "ysl|saint laurent", name: "Saint Laurent" },
  { words: "fendi", name: "Fendi" },
  { words: "celine", name: "Celine" },
  { words: "balenciaga", name: "Balenciaga" },
  { words: "burberry", name: "Burberry" },
  { words: "versace", name: "Versace" },
  { words: "givenchy", name: "Givenchy" },
  { words: "valentino", name: "Valentino" },
  { words: "miu miu", name: "Miu Miu" },
  { words: "dolce(?: (?:&|and) gabbana)?|d ?& ?g", name: "Dolce & Gabbana" },
  { words: "bottega( veneta)?", name: "Bottega Veneta" },
  { words: "loewe", name: "Loewe" },
  { words: "coach", name: "Coach" },
  { words: "kate spade", name: "Kate Spade" },
  { words: "michael kors|\\bmk\\b", name: "Michael Kors" },
  { words: "marc jacobs", name: "Marc Jacobs" },
  { words: "tory burch", name: "Tory Burch" },
  { words: "b[eé]is", name: "Béis" },
  { words: "tumi", name: "Tumi" },
  { words: "samsonite", name: "Samsonite" },
  {
    words: "ray[- ]?bans?",
    name: "Ray-Ban",
    means: ["accessory", "sunglasses"],
  },
  { words: "oakleys?", name: "Oakley", means: ["accessory", "sunglasses"] },
  { words: "warby parkers?", name: "Warby Parker" },
  { words: "rolex", name: "Rolex", means: ["accessory", "watch"] },
  { words: "apple watch", name: "Apple", means: ["accessory", "watch"] },
  { words: "cartier", name: "Cartier" },
  { words: "tiffany", name: "Tiffany" },
  { words: "pandora", name: "Pandora" },
  { words: "kendra scott", name: "Kendra Scott" },
  { words: "mejuri", name: "Mejuri" },
];

/** Mostly clothes, so a brand by itself is something to wear. */
const CLOTHES: Brand[] = [
  {
    words: "levi'?s(?: \\d{3}s?)?",
    name: "Levi's",
    means: ["bottom", "jeans"],
  },
  { words: "agolde", name: "Agolde", means: ["bottom", "jeans"] },
  { words: "501s", name: "Levi's", means: ["bottom", "jeans"] },
  {
    words: "(?:7|seven) for all mankind",
    name: "7 For All Mankind",
    means: ["bottom", "jeans"],
  },
  { words: "wranglers?", name: "Wrangler", means: ["bottom", "jeans"] },
  { words: "good american", name: "Good American" },
  { words: "true religion", name: "True Religion" },
  { words: "madewell", name: "Madewell" },
  { words: "lululemon|lulus?", name: "Lululemon" },
  { words: "alo( yoga)?", name: "Alo" },
  { words: "athleta", name: "Athleta" },
  { words: "vuori", name: "Vuori" },
  { words: "gymshark", name: "Gymshark" },
  { words: "fabletics", name: "Fabletics" },
  { words: "orange ?theory", name: "Orangetheory" },
  { words: "skims", name: "Skims" },
  { words: "spanx", name: "Spanx", means: ["under", "shapewear"] },
  { words: "aerie", name: "Aerie" },
  {
    words: "savage x(?: fenty)?|savage fenty",
    name: "Savage X Fenty",
    means: ["under", "bra"],
  },
  { words: "victoria'?s secret", name: "Victoria's Secret" },
  { words: "calvin klein|\\bck\\b", name: "Calvin Klein" },
  { words: "calvins", name: "Calvin Klein", means: ["under", "briefs"] },
  { words: "tommy hilfiger", name: "Tommy Hilfiger" },
  { words: "(polo )?ralph lauren", name: "Ralph Lauren" },
  { words: "lacoste", name: "Lacoste" },
  { words: "abercrombie( (&|and) fitch)?", name: "Abercrombie" },
  { words: "american eagle", name: "American Eagle" },
  { words: "hollister", name: "Hollister" },
  { words: "zara", name: "Zara" },
  { words: "h ?& ?m|h and m", name: "H&M" },
  { words: "uniqlo", name: "Uniqlo" },
  { words: "aritzia", name: "Aritzia" },
  { words: "reformation", name: "Reformation" },
  { words: "anthropologie|anthro", name: "Anthropologie" },
  { words: "free people", name: "Free People" },
  { words: "urban outfitters", name: "Urban Outfitters" },
  { words: "everlane", name: "Everlane" },
  { words: "quince", name: "Quince" },
  { words: "j\\.? ?crew", name: "J.Crew" },
  { words: "banana republic", name: "Banana Republic" },
  { words: "gap", name: "Gap" },
  { words: "old navy", name: "Old Navy" },
  { words: "white house black market|whbm", name: "White House Black Market" },
  { words: "ann taylor", name: "Ann Taylor" },
  { words: "rag (&|and) bone", name: "Rag & Bone" },
  { words: "all ?saints", name: "AllSaints" },
  { words: "ted baker", name: "Ted Baker" },
  { words: "lilly pulitzer", name: "Lilly Pulitzer" },
  { words: "vineyard vines", name: "Vineyard Vines" },
  { words: "s[eé]zane", name: "Sézane" },
  { words: "asos", name: "ASOS" },
  { words: "shein", name: "Shein" },
  { words: "fashion ?nova", name: "Fashion Nova" },
  { words: "pretty ?little ?thing|\\bplt\\b", name: "PrettyLittleThing" },
  { words: "forever (?:21|twenty ?one)", name: "Forever 21" },
  { words: "boohoo", name: "Boohoo" },
  { words: "missguided", name: "Missguided" },
  { words: "nasty gal", name: "Nasty Gal" },
  { words: "oh polly", name: "Oh Polly" },
  { words: "white fox", name: "White Fox" },
  { words: "naked wardrobe", name: "Naked Wardrobe" },
  { words: "edikted", name: "Edikted" },
  { words: "halara", name: "Halara" },
  { words: "brandy melville", name: "Brandy Melville" },
  { words: "pacsun", name: "PacSun" },
  { words: "juicy couture", name: "Juicy Couture" },
  { words: "ed hardy", name: "Ed Hardy" },
  { words: "bcbg", name: "BCBG" },
  { words: "dkny", name: "DKNY" },
  { words: "guess", name: "Guess" },
  { words: "ivy park", name: "Ivy Park" },
  { words: "fear of god", name: "Fear of God" },
  { words: "princess polly", name: "Princess Polly" },
  { words: "house of cb", name: "House of CB" },
  { words: "nordstrom", name: "Nordstrom" },
  { words: "target", name: "Target" },
  { words: "eileen fisher", name: "Eileen Fisher" },
  { words: "hanes", name: "Hanes" },
  { words: "champion", name: "Champion" },
  { words: "under armou?r", name: "Under Armour" },
  { words: "carhartt", name: "Carhartt" },
  { words: "dickies", name: "Dickies" },
  // Outdoors and cold weather
  {
    words: "(the )?north face|tnf",
    name: "The North Face",
  },
  { words: "patagonia", name: "Patagonia" },
  { words: "columbia", name: "Columbia" },
  { words: "arc'?teryx", name: "Arc'teryx" },
  {
    words: "canada goose",
    name: "Canada Goose",
    means: ["layer", "puffer parka"],
  },
  { words: "moncler", name: "Moncler", means: ["layer", "puffer"] },
  { words: "barbour", name: "Barbour", means: ["layer", "jacket"] },
  { words: "mackage", name: "Mackage" },
  { words: "black diamond", name: "Black Diamond" },
  { words: "eddie bauer", name: "Eddie Bauer" },
  { words: "l\\.? ?l\\.? ?bean", name: "L.L.Bean" },
  { words: "lands'? end", name: "Lands' End" },
  { words: "obermeyer", name: "Obermeyer" },
  { words: "roxy", name: "Roxy" },
  { words: "burton", name: "Burton" },
  { words: "helly hansen", name: "Helly Hansen" },
  { words: "marmot", name: "Marmot" },
  { words: "\\brei\\b", name: "REI" },
  { words: "smartwool", name: "Smartwool", means: ["under", "sock"] },
  { words: "darn tough", name: "Darn Tough", means: ["under", "sock"] },
  { words: "bombas", name: "Bombas", means: ["under", "sock"] },
];

/** Makeup, skin and hair. They only say whose lipstick it is. */
const BEAUTY: Brand[] = [
  { words: "fenty(?: beauty| skin)?", name: "Fenty Beauty" },
  { words: "rare beauty", name: "Rare Beauty" },
  { words: "huda beauty", name: "Huda Beauty" },
  { words: "charlotte tilbury", name: "Charlotte Tilbury" },
  { words: "too faced", name: "Too Faced" },
  { words: "urban decay", name: "Urban Decay" },
  { words: "maybelline", name: "Maybelline" },
  { words: "l['’]?or[eé]al", name: "L'Oréal" },
  { words: "nars", name: "NARS" },
  { words: "tarte", name: "Tarte" },
  { words: "nyx", name: "NYX" },
  { words: "clinique", name: "Clinique" },
  { words: "est[eé]e lauder", name: "Estée Lauder" },
  { words: "lanc[oô]me", name: "Lancôme" },
  { words: "laneige", name: "Laneige" },
  { words: "glossier", name: "Glossier" },
  {
    words: "mac(?= (?:lip|foundation|concealer|powder|eye|blush))",
    name: "MAC",
  },
  { words: "drunk elephant", name: "Drunk Elephant" },
  { words: "the ordinary", name: "The Ordinary" },
  { words: "cerave", name: "CeraVe" },
  { words: "cetaphil", name: "Cetaphil" },
  { words: "sol de janeiro", name: "Sol de Janeiro" },
  { words: "bath (?:&|and) body works", name: "Bath & Body Works" },
  { words: "head (?:&|and) shoulders", name: "Head & Shoulders" },
  { words: "olaplex", name: "Olaplex" },
  { words: "dyson", name: "Dyson" },
];

const BRANDS = [...SHOES_AND_BAGS, ...CLOTHES, ...BEAUTY];

const MATCHERS = BRANDS.map(
  (brand) =>
    [
      new RegExp(`(^|[^a-z])(${brand.words})(['’]s)?(?![a-z])`, "i"),
      brand,
    ] as const,
);

// Words that already say what a piece is, so a brand need not.
const SAYS_WHAT =
  /shoe|boot|sneaker|trainer|sandal|slipper|slide|heel|pump|flat|loafer|mule|clog|bag|tote|purse|clutch|backpack|pack|wallet|jean|pant|short|skirt|legging|jogger|sweat|tee|shirt|top|tank|bra|sock|tights|jacket|coat|parka|vest|fleece|hoodie|puffer|sweater|cardigan|dress|glasses|shades|watch|hat|beanie|cap|scarf|glove|belt/;

/**
 * Finds a brand in a name. Returns the brand as it is usually written, and
 * the name in lower case with the brand taken out, ready to be read for
 * colour and cut.
 */
export function brandIn(
  name: string,
  slot: string,
): { brand?: string; text: string } {
  const lower = name.toLowerCase();
  for (const [pattern, brand] of MATCHERS) {
    const match = pattern.exec(lower);
    if (!match) continue;
    const start = match.index + match[1].length;
    const end = match.index + match[0].length;
    const rest = `${lower.slice(0, start)} ${lower.slice(end)}`
      .replace(/\s+/g, " ")
      .trim();
    const stands =
      brand.means &&
      brand.means[0] === slot &&
      // "Ugg boots" says boots, and the brand says which.
      (!SAYS_WHAT.test(rest) ||
        (/\bboots?\b/.test(rest) && / boot$/.test(brand.means[1])))
        ? ` ${brand.means[1]}`
        : "";
    return { brand: brand.name, text: `${rest}${stands}`.trim() };
  }
  return { text: lower };
}

/** Where a brand sits in a name, from its first letter to after its last. */
export function brandSpan(name: string): [start: number, end: number] | null {
  for (const [pattern] of MATCHERS) {
    const match = pattern.exec(name);
    if (match)
      return [match.index + match[1].length, match.index + match[0].length];
  }
  return null;
}

/** Holds the words of a brand together where a line is taken apart. */
const GLUE = "\u2060";
const LONG = BRANDS.filter(({ words }) => words.includes(" ")).map(
  ({ words }) => new RegExp(`(?<![a-z])(?:${words})(?![a-z])`, "gi"),
);

/** Cuts whose small words don't start the next thing. */
const CUTS =
  /(?<![a-z])(?:(?:off|over|above|below) the (?:shoulders?|knees?|calf|ears?|head)|fit (?:and|&) flare)(?![a-z])/gi;

/**
 * A line in which every brand is one word, so that "Nine West boots" are not
 * nine and "H and M sweater" is not two things. An "off the shoulder top" is
 * one as well. `unglued` undoes it.
 */
export const glued = (line: string) =>
  [...LONG, CUTS].reduce(
    (text, brand) => text.replace(brand, (all) => all.replaceAll(" ", GLUE)),
    line,
  );
export const unglued = (line: string) => line.replaceAll(GLUE, " ");

export type SaidBrand = {
  /** What it means by itself: "sneaker" for Nikes. */
  means?: Brand["means"];
  sellsClothes: boolean;
  /** Said as the things themselves: "Uggs", and not "Nike" or "Levi's". */
  isThing: boolean;
  /** What stands before it: "tall" in "tall Uggs". */
  before: string;
};

/** The brand a name ends in, if it does. */
export function brandEnding(name: string): SaidBrand | null {
  const text = unglued(name).trim();
  for (const [pattern, brand] of ENDINGS) {
    const match = pattern.exec(text);
    if (!match) continue;
    return {
      means: brand.means,
      sellsClothes: CLOTHES.includes(brand),
      isThing:
        brand.means !== undefined &&
        (/[^'’s]s$/i.test(match[0]) && !/s$/i.test(brand.name)
          ? true
          : SAID_AS_THINGS.has(brand.name)),
      before: text.slice(0, match.index).trim(),
    };
  }
  return null;
}
/** "Fashion Nova jeans" without the brand it starts with. */
export function withoutBrand(name: string): string {
  const brand = STARTS.find((pattern) => pattern.test(name));
  return brand ? name.replace(brand, "") : name;
}
const STARTS = BRANDS.map(
  ({ words }) => new RegExp(`^(?:${words})(?:['’]s)? (?=\\S)`, "i"),
);
const ENDINGS = BRANDS.map(
  (brand) => [new RegExp(`(?<![a-z])(?:${brand.words})$`, "i"), brand] as const,
);
const SAID_AS_THINGS = new Set(["Dr. Martens", "Crocs", "Spanx"]);

/** Where a brand on its own is worn: "Levi's" on the legs, "Docs" on the feet. */
export function brandSlot(name: string): GarmentSlot | null {
  for (const [pattern, brand] of MATCHERS)
    if (pattern.test(name)) return brand.means?.[0] ?? null;
  return null;
}
