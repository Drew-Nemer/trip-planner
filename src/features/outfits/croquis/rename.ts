/**
 * Keeps a piece's name true to how it looks. When a black turtleneck is made
 * burgundy with a V-neck, it is called "Burgundy V-neck" from then on.
 *
 * Only the words that say what changed are swapped. Brands and personal
 * words stay ("Mom's black turtleneck" becomes "Mom's burgundy turtleneck"),
 * and a name that describes nothing, such as "Lucky one", is left alone.
 */

import { nameKey } from "@/features/packing/words";
import { brandSpan } from "./brands";
import { COLORS, type CroquisSlot, type Look, lookFor } from "./croquis";
import { changesBetween, detailsFor, PALETTE, withChanges } from "./details";
import { type AccessoryStyle, EXTRAS } from "./extras";

/** How one detail is written in a name. */
type Wording = {
  /** Where it goes among the other words, low numbers first. */
  rank: number;
  /** The words that say it already, whichever choice they mean. */
  find: RegExp;
  /** The word for a choice. A choice left out has no word: it is just gone. */
  say: Record<string, string>;
};

const words = (source: string) => new RegExp(`\\b(${source})\\b`, "gi");

// Colours, except the words that are also a cloth or a pattern.
const SHADES = COLORS.map(([shade]) => shade.source.slice(3, -3))
  .filter((source) => !/leopard/.test(source))
  .join("|")
  .replace("denim|indigo|chambray", "indigo");
const SHADE = `((dark|light|bright|deep|pale|soft|dusty)[- ])*(${SHADES})`;
const COLOR: RegExp = words(
  `${SHADE}(( and | & |[/ -])${SHADE})*|(dark|light|mid|medium)[- ]wash`,
);

const PRINT: Wording = {
  rank: 20,
  find: words(
    "argyle|fair[- ]?isle|nordic|icelandic|houndstooth|dogtooth|gingham|checkerboard|checkered|checked|(pin|chalk|banker)[- ]?strip(ed?|es)|breton( stripes?)?|strip(ed?|es|y)|plaid|tartan|polka[- ]dots?|polka[- ]dotted|dott(ed|y)|dots|spott(ed|y)|floral|flowery|botanical|ditsy|((zebra|tiger|snake|cow|leopard|cheetah|jaguar|animal|python|dalmatian|camo|camouflage)([- ]?(print|skin))?)",
  ),
  say: {
    stripes: "striped",
    pinstripe: "pinstripe",
    plaid: "plaid",
    gingham: "gingham",
    houndstooth: "houndstooth",
    argyle: "argyle",
    fairisle: "Fair Isle",
    dots: "polka dot",
    floral: "floral",
    animal: "leopard print",
    zebra: "zebra print",
    tiger: "tiger print",
    snake: "snake print",
    cow: "cow print",
    camo: "camo",
  },
};

const MATERIAL: Wording = {
  rank: 30,
  find: words(
    "(chunky )?cable([- ]?knit)?|fisherman|aran|rib(bed)?([- ]?knit)?|waffle([- ]?knit)?|pointelle|sequin(s|ed)?|sparkly|glitter(y)?|beaded|rhinestone|embellished|lace(?![- ]?up)|lacy|crochet|eyelet|sheer|mesh|chiffon|tulle|organza|fishnet|velvet|velour|satin|silk(y)?|corduroy|tweed|boucl[eé]|herringbone|(faux |vegan |patent )?leather|vinyl|patent|latex|suede|sherpa|teddy|fleece|(faux )?fur|furry|fuzzy|shearling|mohair|angora|fluffy|plush|quilted|padded|denim|jean|knit(ted)?|cashmere|merino|wool(en)?|felt|cotton|linen",
  ),
  say: {
    knit: "knit",
    cable: "cable knit",
    ribbed: "ribbed",
    wool: "wool",
    fuzzy: "fleece",
    fur: "fur",
    denim: "denim",
    leather: "leather",
    satin: "satin",
    velvet: "velvet",
    lace: "lace",
    sequin: "sequin",
    quilted: "quilted",
    corduroy: "corduroy",
    tweed: "tweed",
    sheer: "sheer",
    net: "fishnet",
  },
};

const NECK: Wording = {
  rank: 38,
  find: words(
    "turtle[- ]?necks?|(mock|roll|high|funnel)[- ]?necks?|cowl([- ]?necks?)?|off[- ](the[- ])?shoulder|bardot|cold[- ]shoulder|(one|single)[- ]shoulder|halter([- ]?neck)?|sweetheart([- ]?neck(line)?)?|v[- ]?necks?|plunge|plunging|strapless|tube|bandeau|spaghetti[- ]straps?|strappy|square([- ]?neck)?|boat[- ]?neck|bateau|scoop([- ]?neck)?|crew[- ]?necks?|collared",
  ),
  say: {
    crew: "crewneck",
    scoop: "scoop neck",
    v: "V-neck",
    square: "square neck",
    boat: "boat neck",
    turtle: "turtleneck",
    cowl: "cowl neck",
    collar: "collared",
    sweetheart: "sweetheart",
    straps: "strappy",
    halter: "halter",
    offshoulder: "off-the-shoulder",
    oneshoulder: "one-shoulder",
    strapless: "strapless",
  },
};
/** Necklines that can be what the piece is called: "Black turtleneck". */
const NECK_NOUN = /(neck|crew)s?$/i;

const SLEEVE: Wording = {
  rank: 15,
  find: words(
    "(long|short|cap|elbow)[- ]sleeved?|(three[- ]quarter|3\\/4)[- ]sleeved?|sleeveless",
  ),
  say: {
    none: "sleeveless",
    short: "short-sleeve",
    elbow: "elbow-sleeve",
    long: "long-sleeve",
  },
};
const FIT: Wording = {
  rank: 10,
  find: words(
    "over-?sized?|slouchy|baggy|boxy|boyfriend|fitted|slim([- ]fit)?|tight|relaxed|loose|flowy",
  ),
  say: { fitted: "fitted", relaxed: "relaxed", oversized: "oversized" },
};
const LEG: Wording = {
  rank: 40,
  find: words(
    "skinny|slim|straight([- ]leg)?|wide([- ]leg)?|palazzo|baggy|barrel|balloon|flared?|boot-?cut|bell[- ]bottom",
  ),
  say: {
    skinny: "skinny",
    straight: "straight-leg",
    wide: "wide-leg",
    flare: "flared",
    jogger: "jogger",
  },
};
const SKIRT_LENGTH: Wording = {
  rank: 45,
  find: words(
    "micro([- ]mini)?|mini|knee[- ]length|midi|tea[- ]length|maxi|floor[- ]length|short|long(?![- ]sleeve)",
  ),
  say: {
    micro: "micro",
    mini: "mini",
    knee: "knee-length",
    midi: "midi",
    maxi: "maxi",
  },
};
const shapeSays = (pencil: string): Wording => ({
  rank: 40,
  find: words(
    "a[- ]line|pleated|wrap|pencil|sheath|column|body[- ]?con|bandage|fitted|tight",
  ),
  say: {
    aline: "A-line",
    pleated: "pleated",
    wrap: "wrap",
    pencil,
    bodycon: "bodycon",
    bandage: "bandage",
  },
});
const BONED: Wording = {
  rank: 39,
  find: words("corset|bustier|boned"),
  say: { yes: "corset" },
};
const HOOD: Wording = {
  rank: 35,
  find: words("hooded"),
  say: { yes: "hooded" },
};
const BOW: Wording = {
  rank: 37,
  find: words("(pussy[- ])?bow([- ]neck)?|tie[- ]neck"),
  say: { yes: "bow" },
};
const TOP_LENGTH: Wording = {
  rank: 12,
  find: words("cropped|crop|longline|(un)?tucked( in)?"),
  say: { crop: "cropped", long: "longline" },
};

/** The words each kind of piece uses for the details it has. */
function wordingsFor(look: Look): Record<string, Wording> {
  const cloth = { print: PRINT, material: MATERIAL };
  switch (look.draw) {
    case "top":
      return {
        ...cloth,
        neck: NECK,
        sleeve: SLEEVE,
        fit: FIT,
        length: TOP_LENGTH,
        boned: BONED,
        hood: HOOD,
        closure: {
          rank: 36,
          find: words(
            "button[- ](up|down|front)|buttoned|((quarter|half|full|1\\/4|1\\/2)[- ])?zip([- ](up|front))?|henley",
          ),
          say: {
            buttons: "button-up",
            placket: "henley",
            halfzip: "quarter-zip",
            zip: "zip-up",
          },
        },
        bow: BOW,
        contrast: {
          rank: 21,
          find: words("(white|contrast)[- ]collar(ed)?"),
          say: { yes: "white-collar" },
        },
      };
    case "pants":
      return {
        ...cloth,
        leg: LEG,
        length: {
          rank: 42,
          find: words(
            "cropped|capri|ankle([- ]length)?|bermuda|full[- ]length|micro|mid[- ]thigh|short(?=[- ]shorts)",
          ),
          say: {
            micro: "micro",
            mid: "mid-thigh",
            cropped: "cropped",
            capri: "capri",
            bermuda: "Bermuda",
          },
        },
        finish: {
          rank: 41,
          find: words(
            "tailored|pleated|cargo|track|board|cut[- ]?offs?|raw[- ]hem|frayed|distressed|ripped",
          ),
          say: {
            tailored: "tailored",
            cargo: "cargo",
            sport: "track",
            raw: "raw-hem",
          },
        },
      };
    case "skirt":
      return { ...cloth, shape: shapeSays("pencil"), length: SKIRT_LENGTH };
    case "dress":
      return {
        ...cloth,
        neck: NECK,
        sleeve: SLEEVE,
        fit: FIT,
        boned: BONED,
        bow: BOW,
        shape: shapeSays("sheath"),
        length: SKIRT_LENGTH,
      };
    case "jumpsuit":
      return { ...cloth, neck: NECK, sleeve: SLEEVE, leg: LEG };
    case "set":
      return {
        ...cloth,
        neck: NECK,
        sleeve: SLEEVE,
        fit: FIT,
        leg: LEG,
        bottom: {
          rank: 50,
          find: words("shorts?(?![- ]sleeve)|skirt"),
          say: { shorts: "short", skirt: "skirt" },
        },
      };
    case "swim":
      return {
        ...cloth,
        neck: NECK,
        rise: {
          rank: 42,
          find: words("(high|low)[- ]?waist(ed)?|(high|low)[- ]?rise"),
          say: { high: "high-waist" },
        },
      };
    case "outer":
      return {
        ...cloth,
        hood: HOOD,
        length: {
          rank: 12,
          find: words("cropped|crop|longline|long(?![- ]sleeve)|thigh-length"),
          say: { crop: "cropped", long: "long" },
        },
        closure: {
          rank: 25,
          find: words(
            "double[- ]breasted|zip[- ](up|front)|zippered|button[- ](up|down|front)",
          ),
          say: {
            double: "double-breasted",
            zip: "zip-up",
            buttons: "button-up",
          },
        },
        belted: {
          rank: 26,
          find: words("belted"),
          say: { yes: "belted" },
        },
        trim: {
          rank: 11,
          find: words("(faux )?(fur|shearling|sherpa)[- ](trim(med)?|lined)"),
          say: { yes: "fur-trimmed" },
        },
      };
    case "tights":
    case "socks":
      return {
        ...cloth,
        height: {
          rank: 40,
          find: words(
            "(thigh|knee)[- ]high|over[- ]the[- ]knee|ankle|no[- ]show|crew",
          ),
          say: {
            ankle: "ankle",
            knee: "knee-high",
            thigh: look.draw === "socks" ? "over-the-knee" : "thigh-high",
          },
        },
      };
    default:
      return cloth;
  }
}

const SHOE_KINDS: Record<string, string> = {
  sneakers: "sneakers",
  hightops: "high-tops",
  flats: "flats",
  loafers: "loafers",
  maryjanes: "Mary Janes",
  mules: "mules",
  slippers: "slippers",
  sandals: "sandals",
  strappy: "strappy heels",
  heels: "heels",
  kitten: "kitten heels",
  block: "block heels",
  slingbacks: "slingbacks",
  platforms: "platforms",
  wedges: "wedges",
  flipflops: "flip-flops",
  oxfords: "oxfords",
  ankle: "ankle boots",
  chelsea: "Chelsea boots",
  chunky: "combat boots",
  cowboy: "cowboy boots",
  snow: "snow boots",
  ski: "ski boots",
  skates: "ice skates",
  rain: "rain boots",
  knee: "knee-high boots",
  otk: "over-the-knee boots",
};
const BAG_KINDS: Record<string, string> = {
  crossbody: "crossbody bag",
  shoulder: "shoulder bag",
  mini: "mini bag",
  bucket: "bucket bag",
  tote: "tote",
  tophandle: "top-handle bag",
  clutch: "clutch",
  beltbag: "belt bag",
  backpack: "backpack",
  duffel: "weekender",
};
const OUTER_KINDS: Record<string, string> = {
  jacket: "jacket",
  blazer: "blazer",
  coat: "coat",
  puffer: "puffer jacket",
  cardigan: "cardigan",
  waistcoat: "waistcoat",
  cape: "cape",
};

type Noun = {
  /** One of them, however many there are of it: "sweater", but "jeans". */
  one: RegExp;
  /** One or several: "sweaters" too. */
  any: RegExp;
};
const called = (source: string): Noun => ({
  one: words(source),
  any: words(`(${source})(e?s)?`),
});

/** What a piece can be called, for each part of the body. */
const NOUNS: Partial<Record<Look["draw"], Noun>> = {
  top: called(
    "t-?shirts?|tees?|(under)?shirt|sweater|pullover|jumper|blouse|top|tank( top)?|cami(sole)?|bodysuit|leotard|hoodie|sweatshirt|polo|henley|tunic|flannel|thermal|jersey|rash ?guard|bra(lette)?",
  ),
  tights: called("tights|stockings?|panty ?hose|hosiery|nylons|hold[- ]ups"),
  socks: called("socks?"),
  pants: called(
    "jeans|pants|trousers|slacks|chinos?|khakis|cords|leggings|jeggings|joggers|sweatpants|sweats|shorts|jorts|capris|culottes|skirt|skort",
  ),
  dress: called(
    "dress|(night)?gown|nightie|nightdress|nightshirt|cover-?up|[ck]aftan|jumpsuit|romper|playsuit|overalls|dungarees|catsuit|onesie|((two|one)[- ]piece )?(swim ?suit|bathing suit)|one[- ]piece|swimwear|bikini|tankini|monokini|((pajama|pyjama|pj|track|sweat|lounge|matching|two[- ]piece)[- ])?set|pajamas?|pyjamas?|pjs?|sleepwear|loungewear|(track|sweat|pant)?suit",
  ),
  outer: called(
    "((puffer|bomber|moto|trench|pea|over|top|rain|suit|sport|sweater)[- ]?)*(jacket|coat|vest)|waistcoat|blazer|trench|duster|puffer|cardigan|cape|poncho|shawl|kimono|parka|bomber|anorak|windbreaker|gilet|shacket|hoodie|robe",
  ),
  shoes: called(
    "((over[- ]the[- ]knee|otk|thigh[- ]high|knee[- ]high|tall|riding|cowboy|cowgirl|western|rain|rubber|snow|winter|hiking|combat|work|chelsea|ankle([- ]strap)?|lace[- ]up|strappy|heeled|platform|wedge|ballet|running|tennis|high[- ]top|stiletto|slingback|kitten|block|ski|ice|dress)[- ]+)*(boots?|booties|heels?|pumps?|stilettos?|slingbacks?|sneakers?|trainers|runners|high[- ]tops?|flats?|loafers?|oxfords?|brogues?|moccasins?|mules?|clogs?|slippers?|slides?|sandals?|flip[- ]?flops?|platforms?|wedges?|espadrilles?|mary[- ]?janes?|wellies|skates|derbies|shoes?)",
  ),
  accessory: called(
    "(((wide|small)[- ]brim(med)?|trapper|bobble|pom([- ]?pom)?s?|sun|bucket|ski|winter|baseball|ball|aviator|bomber|floppy|panama|fur|cowboy|cowgirl|swim|shower)[- ]+)*(hats?|beanies?|toques?|caps?|helmets?)|berets?|head[- ]?scar(f|ves)|hijab|ear[- ]?muffs|fedora|ushanka|snapback|balaclava|((neck|silk)[- ])?(scarf|scarves)|bandana|neckerchief|((neck|leg|snow) )?gaiters?|snood|((opera|evening|ski|fingerless|leather)[- ]+)*gloves?|mittens?|belts?|((ski|snow|swim|swimming)[- ])?goggles|((cat[- ]?eye|round|over-?sized|sports?|aviator|reading|eye)[- ]?)*(sun)?glasses|aviators?|shades|readers|((pearl|pendant)[- ])*necklace|choker|pearls|pendant|((drop|pearl|stud|hoop)[- ])*earrings?|hoops|studs|bracelet|bangles?|cuff ?links|cuff|watch|headband|hair[- ](bow|clip|ribbon)|scrunchie|barrette|tiara|fascinator|crown|((bow|neck|skinny)[- ]?)?tie|anklet|ring|brooch|leg ?warmers|suspenders|pocket square",
  ),
  bag: called(
    "((cross-?body|shoulder|mini|micro|bucket|tote|top[- ]handle|belt|fanny|bum|waist|duffel|duffle|gym|weekender|overnight|evening|messenger|saddle|sling|camera|hobo)[- ]+)*(bag|pack|tote|clutch|wristlet|pouch|backpack|rucksack|daypack|weekender|duffel|duffle|purse|handbag|satchel|cross-?body|hobo|messenger|shopper)",
  ),
};
NOUNS.skirt = NOUNS.pants;
NOUNS.jumpsuit = NOUNS.dress;
NOUNS.set = NOUNS.dress;
NOUNS.swim = NOUNS.dress;
const NOUN_RANK = 60;

/** The word for several of them: "tops", "dresses". "Jeans" are jeans. */
const several = (word: string) =>
  word
    .replace(/scarf$/, "scarve")
    .replace(/(ss|sh|ch|x)$/, "$1e")
    .replace(/([^s])$/, "$1s");

const KNITTED = new Set(["knit", "cable", "ribbed", "wool", "fuzzy"]);

/** What an accessory is called. Clear glass is not for the sun. */
const glassesNoun = (style: AccessoryStyle, clear?: boolean) =>
  clear
    ? EXTRAS[style].noun.replace("sunglasses", "glasses")
    : EXTRAS[style].noun;

/** What the piece should be called now, or null when its word still fits. */
function nounFor(from: Look, to: Look, now: string): string | null {
  const was = now.toLowerCase();
  switch (to.draw) {
    case "skirt":
      return from.draw === "skirt" ? null : "skirt";
    case "pants": {
      const short = (look: Look) =>
        look.draw === "pants" &&
        (look.length === "short" || look.length === "bermuda");
      const denim = to.material === "denim";
      if (from.draw !== "pants" || short(from) !== short(to))
        return short(to) ? "shorts" : denim ? "jeans" : "pants";
      // "Levi's" on its own already says what it is.
      if (!was) return null;
      if (short(to)) return was === "jorts" && !denim ? "shorts" : null;
      if (was === "jeans" ? !denim : denim) return denim ? "jeans" : "pants";
      const shaped = /legging|jegging|jogger|sweat|culotte/.test(was);
      return shaped && from.leg !== to.leg ? "pants" : null;
    }
    case "dress":
      return from.draw === "dress" ? null : "dress";
    case "jumpsuit":
      if (from.draw === "jumpsuit" && from.length === to.length) return null;
      return to.length === "short" ? "romper" : "jumpsuit";
    case "set":
      return from.draw === "set" ? null : "set";
    case "swim":
      if (from.draw === "swim" && from.style === to.style) return null;
      return to.style === "bikini" ? "bikini" : "swimsuit";
    case "top":
      if (was === "hoodie" && !to.hood) return "sweatshirt";
      if (was === "polo" && to.closure !== "placket") return "shirt";
      if (
        /sweater|pullover|jumper/.test(was) &&
        to.material &&
        !KNITTED.has(to.material)
      )
        return "top";
      if (/^(tank|cami)/.test(was) && to.sleeve !== "none") return "top";
      return null;
    case "outer":
      if (
        from.draw === "outer" &&
        from.style === to.style &&
        from.sleeves === to.sleeves
      )
        return null;
      if (to.sleeves || to.style === "cape") return OUTER_KINDS[to.style];
      return to.style === "puffer" ? "puffer vest" : "vest";
    case "shoes":
      return from.draw === "shoes" && from.style === to.style
        ? null
        : SHOE_KINDS[to.style];
    case "bag":
      return from.draw === "bag" && from.style === to.style
        ? null
        : BAG_KINDS[to.style];
    case "accessory":
      return from.draw === "accessory" &&
        from.style === to.style &&
        from.clear === to.clear
        ? null
        : glassesNoun(to.style, to.clear);
    case "tights":
      return from.draw === "tights" && from.height === to.height
        ? null
        : to.height === "waist"
          ? "tights"
          : "stockings";
    default:
      return null;
  }
}

/** The name of the nearest colour that has one. */
export function colorName(hex: string): string {
  const parts = (value: string) =>
    [1, 3, 5].map((at) => Number.parseInt(value.slice(at, at + 2), 16));
  const [r, g, b] = parts(hex);
  let best = PALETTE[0];
  let least = Number.POSITIVE_INFINITY;
  for (const each of PALETTE) {
    const [r2, g2, b2] = parts(each.hex);
    // Weighted the way the eye tells colours apart, green most.
    const far = 3 * (r - r2) ** 2 + 6 * (g - g2) ** 2 + 2 * (b - b2) ** 2;
    if (far < least) [best, least] = [each, far];
  }
  const name = best.name.toLowerCase();
  return name === "denim" ? "denim blue" : name;
}

/** The word a name has for what the piece is, one of it: "boot", "skirt". */
export function nounOf(name: string, slot: CroquisSlot): string | null {
  const look = lookFor(name, slot);
  const noun = look && NOUNS[look.draw];
  const said = noun && name.match(noun.any)?.at(-1);
  return said ? nameKey(said.split(/[\s-]+/).at(-1) ?? said) : null;
}

type Span = { start: number; end: number; rank: number };

/** Hides the brand and personal words, so they are never taken for a detail. */
function masked(name: string): string {
  const hide = (text: string) => "_".repeat(text.length);
  const brand = brandSpan(name);
  const open = brand
    ? name.slice(0, brand[0]) +
      hide(name.slice(brand[0], brand[1])) +
      name.slice(brand[1])
    : name;
  return open.replace(/\p{L}+['’]s\b/gu, hide);
}

const tidy = (name: string) =>
  name
    .replace(/\s+/g, " ")
    .replace(/^(and|&|,)\s|\s(and|&|,)$/gi, "")
    .trim();

/** A name being rewritten, one detail at a time. */
class Wordsmith {
  constructor(
    public name: string,
    private readonly wordings: Record<string, Wording>,
    private readonly noun: RegExp | undefined,
  ) {}

  has(find: RegExp): boolean {
    return [...masked(this.name).matchAll(find)].length > 0;
  }

  first(find: RegExp): string {
    const match = [...masked(this.name).matchAll(find)][0];
    return match?.[0] ?? "";
  }

  /** Puts a word where the old one was and drops any others like it. */
  swap(find: RegExp, word: string): boolean {
    const matches = [...masked(this.name).matchAll(find)];
    if (matches.length === 0) return false;
    let next = this.name;
    for (const [order, match] of [...matches.entries()].reverse())
      next =
        next.slice(0, match.index) +
        (order === 0 ? word : "") +
        next.slice(match.index + match[0].length);
    this.name = tidy(next);
    return true;
  }

  /**
   * Adds a word in its usual place, before the words that come after it.
   * False when the name has nothing that describes a piece to hang it on.
   */
  add(word: string, rank: number): boolean {
    const spans = this.spans();
    const after = spans.find((span) => span.rank > rank);
    const before = spans.findLast((span) => span.rank <= rank);
    const brand = brandSpan(this.name);
    const at =
      after?.start ??
      before?.end ??
      (brand ? (rank < NOUN_RANK ? brand[0] : brand[1]) : null);
    if (at === null) return false;
    let tail = this.name.slice(at);
    // "Turtleneck" stops being the first word of "Burgundy turtleneck".
    if (at === 0 && after && !/^(v-|a-line|mary|chelsea|bermuda)/i.test(tail))
      tail = tail[0].toLowerCase() + tail.slice(1);
    this.name = tidy(`${this.name.slice(0, at)} ${word} ${tail}`);
    return true;
  }

  private spans(): Span[] {
    const text = masked(this.name);
    const found = (find: RegExp, rank: number): Span[] =>
      [...text.matchAll(find)].map((match) => ({
        start: match.index,
        end: match.index + match[0].length,
        rank,
      }));
    return [
      ...found(COLOR, 0),
      ...Object.values(this.wordings).flatMap(({ find, rank }) =>
        found(find, rank),
      ),
      ...(this.noun ? found(this.noun, NOUN_RANK) : []),
    ].sort((a, b) => a.start - b.start);
  }
}

const values = (look: Look) =>
  new Map(detailsFor(look).map(({ key, value }) => [key, value]));

/**
 * The name a piece should have after a change. `tapped` is the detail the
 * person chose; the others may have followed from it, and those are only
 * corrected in the name, never added to it.
 */
export function renamed(
  name: string,
  slot: CroquisSlot,
  from: Look,
  to: Look,
  tapped: string,
): string {
  const [was, now] = [values(from), values(to)];
  const switched = from.draw !== to.draw;
  const wordings = wordingsFor(to);
  const { one, any: noun } = NOUNS[to.draw] ?? {};
  const text = new Wordsmith(name, wordings, noun);

  // A skirt that becomes trousers is no longer pleated or mini.
  if (switched)
    for (const key of ["shape", "leg", "length"]) {
      const old = wordingsFor(from)[key];
      if (old) text.swap(old.find, "");
    }

  const nowCalled = noun ? text.first(noun) : "";
  // "White sweaters" are still several when they are navy, or satin tops.
  const areSeveral =
    (one !== undefined && nowCalled.replace(one, "") !== "") ||
    /necks$/i.test(text.first(NECK.find));
  const asMany = (word: string) => (areSeveral ? several(word) : word);
  const nounNow = nounFor(
    from,
    to,
    areSeveral ? nameKey(nowCalled) : nowCalled,
  );
  const call = nounNow && asMany(nounNow);
  if (call && noun && !text.swap(noun, call)) text.add(call, NOUN_RANK);
  // "Jeans" said denim; whatever they are called now has to.
  if (/^(jeans|jorts)$/i.test(nowCalled) && call && call !== "jeans")
    if (to.material === "denim" && !text.has(MATERIAL.find))
      text.add("denim", MATERIAL.rank);

  if (was.get("color") !== now.get("color") && now.get("color")) {
    const word = colorName(now.get("color") ?? "");
    if (!text.swap(COLOR, word)) text.add(word, 0);
  }
  for (const [key, { find, say, rank }] of Object.entries(wordings)) {
    const value = now.get(key);
    if (value === undefined || (!switched && was.get(key) === value)) continue;
    if (switched && !was.has(key)) continue;
    if (was.get(key) === value) continue;
    // Jeans need no "denim" in front of them.
    const said = key === "material" && value === "denim" && call === "jeans";
    const word = said || (key !== tapped && key === "sleeve") ? "" : say[value];
    const isNoun = NECK_NOUN.test(word ?? "") && !(noun && text.has(noun));
    const written = word && isNoun ? asMany(word) : word;
    if (!text.swap(find, written ?? "") && written && key === tapped)
      text.add(written, rank);
  }

  // Something has to say what it is: "Black halter" needs its "top".
  if (to.draw === "top" && noun && !text.has(noun)) {
    const neck = text.first(NECK.find);
    if (!NECK_NOUN.test(neck) && text.name !== name)
      text.add(
        asMany(to.material && KNITTED.has(to.material) ? "sweater" : "top"),
        NOUN_RANK,
      );
  }

  const next = settled(name, text.name);
  if (!next || next.length > 120) return name;
  // The name must still lead to this exact drawing, or it is not a true name.
  const read = lookFor(next, slot);
  if (!read) return name;
  const drawn = values(withChanges(read, changesBetween(read, to)));
  for (const [key, value] of now)
    if (drawn.get(key) !== value && !(key === "color" && value === ""))
      return name;
  return next;
}

/** Writes the new name the way the old one was: Title Case, or first letter only. */
function settled(old: string, next: string): string {
  const capital = (word: string) => word[0].toUpperCase() + word.slice(1);
  const known = old
    .split(/\s+/)
    .filter((word) => word.length > 2 && !/^[AV]-/.test(word));
  if (old === old.toUpperCase() && /\p{L}/u.test(old))
    return next.toUpperCase();
  if (known.length > 1 && known.every((word) => word === capital(word)))
    return next.split(" ").map(capital).join(" ");
  return old[0] === old[0]?.toUpperCase() && next ? capital(next) : next;
}
