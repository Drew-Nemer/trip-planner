// Everything the app may suggest packing, and when. Pure data: to teach it
// something new, add a line. `suggest.ts` decides what is shown and how many.
//
// A thing may stand here twice, once for each reason to bring it: sunscreen is
// a must on a hot trip and a nice extra on a snowy one. The first reason that
// holds, musts first, is the one that is told.

import type { AmountRule } from "../amounts";
import type { BagKind } from "../bags";
import type { Clue, Clues } from "./clues";

/** 1: can't go without. 2: most people bring it. 3: nice to have. */
export type Level = 1 | 2 | 3;

export type Thing = {
  level: Level;
  /** As it goes on the list. The app files it and draws it by this name. */
  name: string;
  /** Other words for it: something on the list that ends in one is enough. */
  also?: string[];
  /** Kinds from `words.ts` that count as it too: any top is a T-shirt. */
  kinds?: string[];
  /** What ends in its name and is something else: "snow pants". */
  not?: string[];
  /** How many. Left out when one will do, or when `amounts.ts` knows. */
  amount?: AmountRule;
  /** Needed every day, so offered again when far too few are on the list. */
  daily?: true;
  /** Counted in pairs. */
  pairs?: true;
  /** Fewer are needed when some of these are on the list. */
  less?: string[];
  /** One is enough for everyone travelling together. */
  shared?: true;
  /** Mostly packed by women, or by men. A hint, never a rule. */
  often?: "women" | "men";
  /** It is a bag itself, and not needed when one of these is coming. */
  bag?: BagKind;
  /** The reason to bring it, or null for none. Left out: every trip. */
  when?: (trip: Clues) => Clue | null;
};

const COATS = ["coat", "parka", "puffer", "ski jacket", "down jacket"];
const JACKETS = [...COATS, "jacket", "windbreaker", "cardigan", "blazer"];
const TOPS = ["clothing/tops", "clothing/dresses"];
const BOTTOMS = ["clothing/bottoms", "clothing/dresses"];
const NOT_PANTS = [
  "snow pants",
  "ski pants",
  "rain pants",
  "pajama pants",
  "sweatpants",
];
const SKINCARE = ["skincare", "skin care"];
const HOT_TOOLS = ["hot tools", "airwrap"];

const THINGS_BY_REASON: Thing[] = [
  // --- The weather: cold --------------------------------------------------
  {
    level: 1,
    name: "Winter coat",
    also: COATS,
    when: (trip) => trip.freezing,
  },
  {
    level: 1,
    name: "Base layers",
    also: [
      "thermals",
      "thermal",
      "thermal top",
      "long underwear",
      "long johns",
    ],
    amount: { everyDays: 2, max: 3 },
    when: (trip) => trip.freezing ?? trip.plan("snow"),
  },
  {
    level: 1,
    name: "Wool socks",
    also: ["warm socks", "ski socks", "thermal socks", "hiking socks"],
    amount: { perDay: 1, spare: 1, max: 8 },
    daily: true,
    pairs: true,
    less: ["socks"],
    when: (trip) => trip.freezing ?? trip.plan("snow"),
  },
  {
    level: 1,
    name: "Snow boots",
    also: [
      "winter boots",
      "warm boots",
      "insulated boots",
      "waterproof boots",
      "duck boots",
      "ugg",
    ],
    when: (trip) => trip.snow ?? trip.plan("snow"),
  },
  {
    level: 1,
    name: "Waterproof gloves",
    also: ["ski gloves", "snow gloves", "ski mittens", "mittens"],
    when: (trip) => trip.plan("snow") ?? trip.doing("winter"),
  },
  {
    level: 1,
    name: "Gloves",
    also: ["mittens"],
    // Playing in the snow takes the waterproof ones, which do for both.
    when: (trip) =>
      trip.plan("snow") || trip.doing("winter") ? null : trip.freezing,
  },
  {
    level: 1,
    name: "Beanie",
    also: ["winter hat", "wool hat", "knit hat", "fur hat", "warm hat"],
    when: (trip) => trip.freezing ?? trip.plan("snow"),
  },
  {
    level: 2,
    name: "Scarf",
    also: ["scarves", "neck gaiter", "neck warmer", "shawl"],
    when: (trip) => trip.freezing,
  },
  {
    level: 2,
    name: "Sweaters",
    also: ["cardigan", "hoodie", "sweatshirt", "pullover", "fleece"],
    when: (trip) => trip.freezing ?? trip.chilly,
  },
  {
    level: 2,
    name: "Tights",
    also: ["pantyhose", "stockings"],
    often: "women",
    when: (trip) => trip.freezing ?? trip.chilly,
  },
  {
    level: 2,
    name: "Lip balm",
    also: ["chapstick", "aquaphor", "vaseline"],
    when: (trip) => trip.freezing ?? trip.plan("snow"),
  },
  {
    level: 3,
    name: "Hand warmers",
    amount: { fixed: 4 },
    when: (trip) => trip.freezing ?? trip.plan("snow"),
  },
  { level: 3, name: "Earmuffs", when: (trip) => trip.freezing },
  { level: 3, name: "Slippers", when: (trip) => trip.freezing },
  {
    level: 3,
    name: "Hand cream",
    when: (trip) => trip.freezing,
  },
  {
    level: 1,
    name: "Warm jacket",
    also: JACKETS,
    when: (trip) => trip.chilly,
  },
  { level: 3, name: "Beanie", when: (trip) => trip.chilly },
  { level: 3, name: "Scarf", when: (trip) => trip.chilly },

  // --- The weather: warm, and wet -----------------------------------------
  {
    level: 1,
    name: "Sunscreen",
    also: ["sunblock", "spf"],
    shared: true,
    when: (trip) => trip.hot ?? trip.scene("beach", "desert"),
  },
  {
    level: 1,
    name: "Sunglasses",
    also: ["shades"],
    when: (trip) => trip.hot ?? trip.scene("beach", "desert"),
  },
  {
    level: 2,
    name: "Sun hat",
    also: ["straw hat", "bucket hat", "baseball cap", "cap", "visor"],
    when: (trip) =>
      trip.hot ?? trip.scene("beach", "desert") ?? trip.plan("water"),
  },
  {
    level: 2,
    name: "Sandals",
    also: ["flip flops", "slides", "espadrilles"],
    when: (trip) => trip.hot ?? trip.scene("beach") ?? trip.plan("swim"),
  },
  {
    level: 2,
    name: "Shorts",
    amount: { everyDays: 3, max: 3 },
    when: (trip) => trip.hot,
  },
  {
    level: 2,
    name: "Light jacket",
    also: JACKETS,
    when: (trip) => trip.coolNights,
  },
  {
    level: 2,
    name: "Polo shirts",
    amount: { everyDays: 3, max: 3 },
    often: "men",
    when: (trip) => trip.hot ?? trip.sunny,
  },
  {
    level: 2,
    name: "Sunscreen",
    shared: true,
    when: (trip) =>
      trip.sunny ?? trip.plan("outdoors", "water") ?? trip.scene("lake"),
  },
  {
    level: 2,
    name: "Sunglasses",
    when: (trip) =>
      trip.sunny ?? trip.plan("snow", "water") ?? trip.scene("lake"),
  },
  {
    level: 3,
    name: "Sun hat",
    when: (trip) => trip.sunny,
  },
  {
    level: 3,
    name: "After-sun lotion",
    also: ["aloe", "after sun"],
    shared: true,
    when: (trip) => trip.hot,
  },
  {
    level: 3,
    name: "Bug spray",
    also: ["insect repellent"],
    shared: true,
    when: (trip) =>
      trip.sunny && (trip.scene("lake", "forest") ?? trip.plan("outdoors")),
  },
  {
    level: 1,
    name: "Umbrella",
    shared: true,
    when: (trip) => trip.rain,
  },
  {
    level: 2,
    name: "Rain jacket",
    also: ["raincoat", "poncho", "ski jacket"],
    when: (trip) => trip.rain,
  },

  // --- The plans ----------------------------------------------------------
  {
    level: 1,
    name: "Snow pants",
    also: ["ski pants", "bibs", "snowsuit", "ski suit"],
    when: (trip) =>
      trip.plan("ski", "snowboard", "sled") ?? trip.doing("winter"),
  },
  {
    level: 2,
    name: "Goggles",
    when: (trip) => trip.plan("ski", "snowboard"),
  },
  {
    level: 3,
    name: "Helmet",
    when: (trip) => trip.plan("ski", "snowboard"),
  },
  {
    level: 3,
    name: "Sunscreen",
    shared: true,
    when: (trip) => trip.plan("ski", "snowboard"),
  },
  {
    level: 1,
    name: "Swimsuit",
    also: ["bikini", "bathing suit", "swim trunks", "trunks", "one-piece"],
    when: (trip) =>
      trip.plan("water", "spa") ?? trip.doing("water") ?? trip.scene("beach"),
  },
  {
    level: 2,
    name: "Flip flops",
    also: ["sandals", "slides"],
    when: (trip) => trip.doing("water") ?? trip.plan("spa"),
  },
  {
    level: 2,
    name: "Cover-up",
    also: ["cover up", "robe", "caftan", "sarong"],
    often: "women",
    when: (trip) => trip.plan("beach", "swim") ?? trip.scene("beach"),
  },
  {
    level: 2,
    name: "Beach towel",
    when: (trip) => trip.plan("beach") ?? trip.scene("beach"),
  },
  {
    level: 3,
    name: "Bag for wet things",
    also: ["wet bag"],
    shared: true,
    when: (trip) => trip.doing("water") ?? trip.plan("swim", "beach"),
  },
  {
    level: 2,
    name: "Motion sickness pills",
    also: ["dramamine"],
    shared: true,
    when: (trip) => trip.doing("boat") ?? trip.way("ferry"),
  },
  {
    level: 1,
    name: "Hiking boots",
    also: ["trail shoes", "trail runners", "hiking shoes"],
    when: (trip) => trip.plan("hike"),
  },
  {
    level: 2,
    name: "Daypack",
    also: ["backpack", "day bag"],
    when: (trip) => trip.plan("outdoors", "beach"),
  },
  {
    level: 2,
    name: "Water bottle",
    when: (trip) => trip.plan("outdoors", "snow") ?? trip.hot,
  },
  {
    level: 2,
    name: "Boots",
    also: ["booties"],
    when: (trip) => trip.doing("riding"),
  },
  {
    level: 2,
    name: "Jeans",
    also: ["leggings", "riding pants"],
    when: (trip) => trip.doing("riding"),
  },
  {
    level: 2,
    name: "Heels",
    also: ["pumps", "stilettos", "dress shoes", "flats", "loafers"],
    often: "women",
    when: (trip) => trip.doing("dressy", "dancing"),
  },
  {
    level: 2,
    name: "Dress shoes",
    also: ["loafers", "oxfords"],
    often: "men",
    when: (trip) => trip.doing("dressy", "working"),
  },
  {
    level: 2,
    name: "Dress shirts",
    also: ["button-down", "button down", "tuxedo"],
    amount: { everyDays: 3, max: 3 },
    often: "men",
    when: (trip) => trip.doing("dressy", "working"),
  },
  {
    level: 2,
    name: "Blazer",
    also: ["suit", "suit jacket", "sport coat"],
    often: "men",
    when: (trip) => trip.doing("dressy", "working"),
  },
  {
    level: 3,
    name: "Tie",
    also: ["ties", "bow tie"],
    often: "men",
    when: (trip) => trip.doing("dressy"),
  },
  {
    level: 2,
    name: "Jewelry",
    also: ["earrings", "necklace", "bracelet"],
    often: "women",
    when: (trip) => trip.doing("dressy", "dancing"),
  },
  {
    level: 3,
    name: "Clutch",
    also: ["evening bag", "purse"],
    often: "women",
    when: (trip) => trip.doing("dressy", "dancing"),
  },
  {
    level: 3,
    name: "Pantyhose",
    also: ["tights", "stockings"],
    amount: { everyDays: 4, max: 2 },
    often: "women",
    when: (trip) => trip.doing("dressy", "working"),
  },
  {
    level: 1,
    name: "Workout clothes",
    also: ["activewear", "gym clothes"],
    when: (trip) => trip.doing("workout"),
  },
  {
    level: 2,
    name: "Sports bras",
    amount: { everyDays: 2, max: 3 },
    often: "women",
    when: (trip) => trip.doing("workout") ?? trip.plan("hike", "ski"),
  },
  {
    level: 2,
    name: "Earplugs",
    when: (trip) => trip.doing("loud", "dancing"),
  },
  {
    level: 1,
    name: "Laptop",
    also: ["computer", "macbook"],
    when: (trip) => trip.doing("working"),
  },
  {
    level: 2,
    name: "Notebook",
    also: ["journal"],
    when: (trip) => trip.doing("working"),
  },
  {
    level: 3,
    name: "Lint roller",
    shared: true,
    when: (trip) => trip.doing("dressy"),
  },
  {
    level: 1,
    name: "Sleeping bag",
    when: (trip) => trip.plan("camping") ?? trip.doing("camping"),
  },
  {
    level: 2,
    name: "Flashlight",
    also: ["headlamp"],
    when: (trip) => trip.plan("camping", "fire") ?? trip.doing("camping"),
  },
  {
    level: 1,
    name: "Sneakers",
    also: ["walking shoes", "comfy shoes", "running shoes", "tennis shoes"],
    when: (trip) =>
      trip.plan("museum", "tour", "shopping", "walk") ??
      trip.doing("workout") ??
      trip.scene("city", "old-town", "harbor-city", "brownstones", "downtown"),
  },

  // --- Getting there ------------------------------------------------------
  {
    level: 1,
    name: "Passport",
    when: (trip) => trip.abroad,
  },
  {
    level: 1,
    name: "Plug adapter",
    also: ["adapter", "travel adapter", "converter"],
    shared: true,
    when: (trip) => trip.otherPlugs,
  },
  {
    level: 2,
    name: "Local cash",
    also: ["cash", "currency"],
    shared: true,
    when: (trip) => trip.abroad,
  },
  {
    level: 1,
    name: "ID",
    also: ["license", "passport"],
    when: (trip) => trip.way("plane", "train", "bus"),
  },
  {
    level: 1,
    name: "Driver's license",
    also: ["license"],
    when: (trip) => trip.driving,
  },
  {
    level: 2,
    name: "Tickets",
    also: ["ticket", "boarding pass"],
    when: (trip) => trip.way("plane", "train", "bus", "ferry"),
  },
  {
    level: 2,
    name: "Snacks",
    shared: true,
    when: (trip) => trip.way("plane", "train", "bus") ?? trip.driving,
  },
  {
    level: 1,
    name: "Zip bag for liquids",
    bag: "zip_bag",
    also: ["liquids bag", "zip bag", "travel bottles"],
    when: (trip) => trip.carryOnOnly,
  },
  {
    level: 2,
    name: "Zip bag for liquids",
    bag: "zip_bag",
    also: ["liquids bag", "zip bag", "travel bottles"],
    when: (trip) => trip.way("plane"),
  },
  {
    level: 2,
    name: "Car charger",
    also: ["phone car mount"],
    shared: true,
    when: (trip) => trip.driving,
  },
  {
    level: 2,
    name: "Ice scraper",
    shared: true,
    when: (trip) => trip.driving && (trip.snow ?? trip.freezing),
  },
  {
    level: 3,
    name: "Travel pillow",
    also: ["neck pillow"],
    when: (trip) => trip.way("plane", "train", "bus"),
  },
  {
    level: 3,
    name: "Book",
    also: ["kindle", "magazine", "e-reader"],
    when: (trip) => trip.way("plane", "train", "bus") ?? trip.scene("beach"),
  },
  {
    level: 3,
    name: "Compression socks",
    amount: { fixed: 1 },
    when: (trip) => trip.way("plane"),
  },

  // --- What goes with something on the list -------------------------------
  {
    level: 2,
    name: "Strapless bra",
    amount: { fixed: 1 },
    also: ["bra tape", "boob tape"],
    often: "women",
    when: (trip) =>
      trip.with(
        "strapless",
        "off shoulder",
        "off the shoulder",
        "one shoulder",
        "bandeau",
        "tube top",
        "halter",
        "backless",
        "spaghetti strap",
      ),
  },
  {
    level: 3,
    name: "Fashion tape",
    also: ["boob tape", "body tape"],
    often: "women",
    when: (trip) =>
      trip.with("strapless", "wrap dress", "backless", "plunge", "low cut"),
  },
  {
    level: 3,
    name: "Shapewear",
    also: ["spanx", "slip"],
    often: "women",
    when: (trip) =>
      trip.with("dress(?! (?:shirt|shoe|sock|pant)s?)", "gown", "bodycon"),
  },
  {
    level: 2,
    name: "Band-aids",
    also: ["bandaids", "bandages", "blister pads", "first aid kit"],
    shared: true,
    when: (trip) => trip.with("heels", "new shoes", "stilettos", "pumps"),
  },
  {
    level: 2,
    name: "Heat protectant",
    often: "women",
    when: (trip) =>
      trip.with("curling iron", "straightener", "flat iron", "hot comb"),
  },
  {
    level: 2,
    name: "Makeup remover",
    also: ["micellar water", "makeup wipes", "face wipes"],
    often: "women",
    when: (trip) => trip.with("makeup", "makeup bag", "mascara", "foundation"),
  },
  {
    level: 2,
    name: "Contact solution",
    also: ["lens solution", "saline"],
    when: (trip) => trip.with("contact lenses", "contacts"),
  },
  {
    level: 2,
    name: "Glasses",
    also: ["reading glasses", "prescription glasses"],
    when: (trip) => trip.with("contact lenses", "contacts"),
  },
  {
    level: 1,
    name: "Laptop charger",
    when: (trip) => trip.with("laptop", "macbook", "computer"),
  },
  {
    level: 2,
    name: "Camera charger",
    also: ["camera battery"],
    shared: true,
    when: (trip) => trip.with("camera", "gopro"),
  },
  {
    level: 2,
    name: "Watch charger",
    when: (trip) => trip.with("apple watch", "smart watch", "fitbit", "garmin"),
  },
  { level: 2, name: "Wig cap", when: (trip) => trip.with("wig") },
  {
    level: 2,
    name: "Shaving cream",
    also: ["shave gel"],
    when: (trip) => trip.with("razor"),
  },
  {
    level: 2,
    name: "Curling iron",
    also: ["curling wand", "curler", "hot rollers", ...HOT_TOOLS],
    often: "women",
    when: (trip) => trip.styled("wave", "waves", "wavy", "curl", "curls"),
  },
  {
    level: 2,
    name: "Straightener",
    also: ["flat iron", "hot comb", ...HOT_TOOLS],
    often: "women",
    when: (trip) => trip.styled("straight", "sleek", "pin straight"),
  },
  {
    level: 2,
    name: "Hairspray",
    often: "women",
    when: (trip) => trip.styled("updo", "bun", "chignon", "slicked", "sleek"),
  },
  {
    level: 2,
    name: "Bobby pins",
    also: ["hair pins"],
    often: "women",
    when: (trip) => trip.styled("updo", "bun", "chignon", "twist", "half up"),
  },
  {
    level: 2,
    name: "Lipstick",
    also: ["makeup", "makeup bag"],
    often: "women",
    when: (trip) => trip.styled("lip", "lips", "lipstick"),
  },
];

const OTHER_CHARGERS = [
  "portable charger",
  "laptop charger",
  "camera charger",
  "watch charger",
  "car charger",
];

/**
 * What is plugged in or charged, offered as one group. The first ones are what
 * a phone is used with all day; the others only wait there to be tapped.
 */
const ELECTRONICS: Thing[] = [
  {
    level: 2,
    name: "iPhone",
    also: ["phone", "cell phone", "cellphone", "smartphone"],
  },
  {
    level: 2,
    name: "Computer",
    also: ["laptop", "macbook", "macbook air", "macbook pro", "chromebook"],
  },
  {
    level: 2,
    name: "iPad",
    also: ["tablet", "ipad pro", "ipad air", "ipad mini"],
  },
  {
    // Not for a camera: hers holds a phone. There can be more than one.
    level: 2,
    name: "Phone tripod",
    also: ["tripod", "phone stand"],
    not: ["second tripod"],
  },
  {
    level: 2,
    name: "Portable charger",
    also: ["power bank", "battery pack", "portable battery"],
  },
  {
    level: 2,
    name: "Charging blocks",
    also: [
      "wall charger",
      "charging brick",
      "charging cube",
      "power brick",
      "charger",
    ],
    not: OTHER_CHARGERS,
  },
  {
    level: 2,
    name: "Cables",
    also: ["cord", "charger"],
    not: ["extension cord", ...OTHER_CHARGERS],
  },
  {
    level: 2,
    name: "Headphones",
    also: ["airpods", "air pods", "earbuds", "earphones"],
  },
  { level: 3, name: "Selfie stick" },
  { level: 3, name: "Second tripod" },
  { level: 3, name: "Small light", also: ["ring light", "selfie light"] },
  { level: 3, name: "Camera", also: ["gopro"] },
  { level: 3, name: "Camera lens", also: ["lens"] },
  { level: 3, name: "Memory card", also: ["sd card"] },
];

/** Every trip needs these, wherever it goes. */
const EVERY_TRIP: Thing[] = [
  { level: 1, name: "Wallet", also: ["purse"] },
  { level: 1, name: "ID", also: ["license", "passport"] },
  {
    level: 1,
    name: "Underwear",
    also: ["undies", "panties", "boxers", "briefs", "thong", "knickers"],
    daily: true,
    pairs: true,
  },
  { level: 1, name: "Socks", daily: true, pairs: true },
  {
    level: 1,
    name: "Bras",
    also: ["bra", "bralette"],
    often: "women",
    amount: { everyDays: 2, max: 4 },
  },
  { level: 1, name: "Toothbrush" },
  { level: 1, name: "Toothpaste", shared: true },
  { level: 1, name: "Deodorant", also: ["antiperspirant"] },
  {
    level: 1,
    name: "Medication",
    // Not "pills": a thing for motion sickness is not her medication.
    also: ["meds", "medicine", "prescriptions", "pill case", "pill organizer"],
  },
  {
    level: 1,
    name: "Pajamas",
    also: ["pjs"],
    kinds: ["clothing/sleepwear"],
  },
  {
    level: 2,
    name: "T-shirts",
    kinds: TOPS,
    amount: { perDay: 1, max: 7 },
    daily: true,
  },
  {
    level: 2,
    name: "Pants",
    kinds: BOTTOMS,
    not: NOT_PANTS,
    daily: true,
  },
  {
    level: 2,
    name: "Shampoo",
    shared: true,
  },
  { level: 2, name: "Conditioner", shared: true },
  {
    level: 2,
    name: "Body wash",
    also: ["shower gel", "soap"],
    shared: true,
  },
  { level: 2, name: "Face wash", also: ["cleanser", ...SKINCARE] },
  {
    level: 2,
    name: "Face moisturizer",
    also: ["face cream", "moisturizer", ...SKINCARE],
  },
  {
    level: 2,
    name: "Body lotion",
    also: ["lotion", "body cream", "body butter"],
    not: ["after-sun lotion", "hand lotion", "face lotion", "suntan lotion"],
  },
  { level: 2, name: "Hairbrush", also: ["hair brush", "brush", "comb"] },
  {
    level: 2,
    name: "Blow dryer",
    also: ["hair dryer", "hairdryer", ...HOT_TOOLS],
    often: "women",
  },
  { level: 2, name: "Hair ties", also: ["scrunchies"], often: "women" },
  {
    level: 2,
    name: "Makeup bag",
    also: ["makeup", "cosmetics"],
    often: "women",
  },
  { level: 2, name: "Razor", also: ["shaver"] },
  { level: 2, name: "Shaving cream", also: ["shave gel"], often: "men" },
  { level: 2, name: "Belt", often: "men" },
  { level: 2, name: "Sneakers", also: ["walking shoes", "comfy shoes"] },
  { level: 2, name: "Sleep mask", also: ["eye mask"] },
  {
    level: 2,
    name: "Band-aids",
    also: ["bandaids", "bandages", "first aid kit"],
    shared: true,
  },
  { level: 2, name: "Glasses", also: ["reading glasses", "eyeglasses"] },
  { level: 2, name: "Lip balm", also: ["chapstick"] },
  { level: 3, name: "Toner", also: SKINCARE },
  {
    level: 3,
    name: "Straightener",
    also: ["flat iron", ...HOT_TOOLS],
    often: "women",
  },
  { level: 3, name: "Hot comb", often: "women" },
  {
    level: 3,
    name: "Curling iron",
    also: ["curling wand", ...HOT_TOOLS],
    often: "women",
  },
  { level: 3, name: "Hot brush", also: HOT_TOOLS, often: "women" },
  { level: 3, name: "Hair rollers", also: ["rollers"], often: "women" },
  { level: 3, name: "Heat protectant", often: "women" },
  { level: 3, name: "Hairspray", often: "women" },
  { level: 3, name: "Dry shampoo", often: "women" },
  { level: 3, name: "Hair gel", also: ["gel"], not: ["shower gel"] },
  { level: 3, name: "Mousse", often: "women" },
  { level: 3, name: "Edge control", also: ["edges"], often: "women" },
  { level: 3, name: "Hair oil", often: "women" },
  { level: 3, name: "Leave-in conditioner", also: ["leave-in"] },
  { level: 3, name: "Hair clips", also: ["claw clip"], often: "women" },
  { level: 3, name: "Bobby pins", also: ["hair pins"], often: "women" },
  {
    level: 3,
    name: "Bonnet",
    also: ["silk scarf", "satin scarf"],
    often: "women",
  },
  {
    level: 3,
    name: "Makeup remover",
    also: ["micellar water", "makeup wipes"],
    often: "women",
  },
  { level: 3, name: "Makeup brushes", often: "women" },
  { level: 3, name: "Mascara", often: "women" },
  { level: 3, name: "Lipstick", also: ["lip gloss"], often: "women" },
  { level: 3, name: "Setting spray", often: "women" },
  { level: 3, name: "Serum", also: SKINCARE },
  { level: 3, name: "Eye cream", also: SKINCARE },
  { level: 3, name: "Face mask", also: ["sheet mask", ...SKINCARE] },
  { level: 3, name: "Face wipes", also: ["wipes"] },
  {
    level: 3,
    name: "Tampons",
    also: ["pads", "menstrual cup"],
    often: "women",
  },
  { level: 3, name: "Perfume", often: "women" },
  { level: 3, name: "Cotton pads", also: ["cotton rounds"], often: "women" },
  { level: 3, name: "Tweezers", often: "women" },
  {
    level: 3,
    name: "Undershirts",
    also: ["undershirt"],
    often: "men",
    amount: { perDay: 1, max: 7 },
  },
  { level: 3, name: "Beard trimmer", also: ["trimmer"], often: "men" },
  { level: 3, name: "Aftershave", often: "men" },
  { level: 3, name: "Cologne", often: "men" },
  { level: 3, name: "Floss", also: ["floss picks"] },
  { level: 3, name: "Q-tips", also: ["cotton swabs"], shared: true },
  { level: 3, name: "Pain reliever", shared: true },
  { level: 3, name: "Vitamins", also: ["supplements"] },
  { level: 3, name: "Hand sanitizer", also: ["sanitizer"], shared: true },
  { level: 3, name: "Tissues", shared: true },
  { level: 3, name: "Nail clippers", also: ["nail file"], shared: true },
  { level: 3, name: "Water bottle" },
  { level: 3, name: "Earplugs" },
  { level: 3, name: "Laundry bag", shared: true },
  { level: 3, name: "Umbrella", shared: true },
];

export const THINGS: Thing[] = [
  ...THINGS_BY_REASON,
  ...EVERY_TRIP,
  ...ELECTRONICS,
];
