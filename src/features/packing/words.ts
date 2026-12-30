import {
  brandEnding,
  type SaidBrand,
  unglued,
  withoutBrand,
} from "@/features/outfits/croquis/brands";
import type { PackingCategory } from "@/lib/database.types";

/**
 * The words the packing list knows. A category is split into kinds (the
 * small headings on the list), and each kind has the names offered while
 * typing and the looser words that file anything else under it.
 */
export type PackingKind = {
  category: PackingCategory;
  /** Unique inside its category. */
  key: string;
  /** The small heading on the list. Null for a category that is not split. */
  label: string | null;
  /** Offered while typing, most usual first. Each one files here exactly. */
  offer: string[];
  /** Whole words, with or without a plural s, that file a thing here. */
  words: string[];
};

/** Kinds are listed in the order their headings are shown. */
export const PACKING_KINDS: PackingKind[] = [
  {
    category: "documents",
    key: "id",
    label: "ID and tickets",
    offer: ["Passport", "ID", "Driver's license", "Tickets", "Insurance card"],
    words: [
      "passport",
      "id",
      "license",
      "licence",
      "ticket",
      "boarding pass",
      "insurance",
      "visa",
      "reservation",
      "confirmation",
      "itinerary",
      "document",
      "paperwork",
      "travel docs",
    ],
  },
  {
    category: "documents",
    key: "money",
    label: "Money and cards",
    offer: ["Wallet", "Cash", "Credit card"],
    words: [
      "wallet",
      "cash",
      "money",
      "coin",
      "checkbook",
      // Not every card: a deck of cards is a game.
      "credit card",
      "debit card",
      "bank card",
      "gift card",
      "visa card",
      "travel card",
      "business card",
      "transit card",
      "metro card",
      "charlie card",
    ],
  },
  {
    category: "documents",
    key: "keys",
    label: "Keys",
    offer: ["Keys", "Car keys"],
    words: ["key", "key fob"],
  },

  {
    category: "health",
    key: "medication",
    label: "Medication",
    offer: [
      "Medication",
      "Pain reliever",
      "Allergy medicine",
      "Pill organizer",
      "Melatonin",
      "Inhaler",
      "Eye drops",
      "Motion sickness pills",
    ],
    words: [
      "medicine",
      "med",
      "medication",
      "prescription",
      "pill",
      "pill case",
      "pill box",
      "advil",
      "tylenol",
      "ibuprofen",
      "aspirin",
      "acetaminophen",
      "aleve",
      "excedrin",
      "painkiller",
      "allergy",
      "antihistamine",
      "benadryl",
      "claritin",
      "zyrtec",
      "allegra",
      "epipen",
      "insulin",
      "birth control",
      "antacid",
      "tums",
      "pepto",
      "imodium",
      "dramamine",
      "motion sickness",
      "nausea",
      "sleep aid",
      "cough drop",
      "cough syrup",
      "cold medicine",
      "dayquil",
      "nyquil",
      "nasal spray",
      "antibiotic",
      "laxative",
    ],
  },
  {
    category: "health",
    key: "vitamins",
    label: "Vitamins and supplements",
    offer: ["Vitamins", "Supplements", "Probiotics", "Electrolytes"],
    words: [
      "vitamin",
      "multivitamin",
      "supplement",
      "probiotic",
      "electrolyte",
      "fish oil",
      "magnesium",
      "collagen",
      "protein powder",
    ],
  },
  {
    category: "health",
    key: "first-aid",
    label: "First aid",
    offer: ["Band-aids", "First aid kit", "Hand sanitizer", "Blister pads"],
    words: [
      "band-aid",
      "bandaid",
      "bandage",
      "first aid",
      "thermometer",
      "sanitizer",
      "blister",
      "moleskin",
      "antiseptic",
      "neosporin",
      "hydrocortisone",
      "heating pad",
      "ice pack",
      "bug spray",
      "insect repellent",
    ],
  },
  {
    category: "health",
    key: "contacts",
    label: "Contact lenses",
    offer: ["Contact lenses", "Contact solution", "Contact case"],
    words: ["contacts", "contact lens", "lens case", "lens solution", "saline"],
  },

  {
    category: "clothing",
    key: "underwear",
    label: "Underwear and hosiery",
    offer: [
      "Underwear",
      "Bras",
      "Socks",
      "Pantyhose",
      "Tights",
      "Shapewear",
      "Sports bra",
      "Strapless bra",
      "Camisole",
      "Slip",
      "Undershirt",
      "Thong",
      "Bralette",
      "Stockings",
      "Knee-highs",
      "Nipple covers",
      "Fashion tape",
      "Boxers",
    ],
    words: [
      "underwear",
      "undies",
      "panties",
      "panty",
      "thong",
      "boxer",
      "brief",
      "bra",
      "bralette",
      "bra insert",
      "shapewear",
      "waist trainer",
      "control top",
      "slip",
      "slip shorts",
      "lingerie",
      "undershirt",
      "camisole",
      "cami",
      "hosiery",
      "tights",
      "stocking",
      "knee high",
      "thigh high",
      "thigh-high",
      "sock",
      "pasties",
      "boob tape",
      "garter",
    ],
  },
  {
    category: "clothing",
    key: "sleepwear",
    label: "Sleepwear",
    offer: ["Pajamas", "Robe", "Nightgown"],
    words: [
      "pajama",
      "pyjama",
      "pjs",
      "pj",
      "nightgown",
      "nightie",
      "nightshirt",
      "robe",
      "sleep shirt",
      "sleep shorts",
      "loungewear",
      "lounge set",
      "sweat set",
      "knit set",
    ],
  },
  {
    category: "clothing",
    key: "tops",
    label: "Tops",
    offer: [
      "T-shirts",
      "Tops",
      "Blouse",
      "Tank top",
      "Long sleeve shirt",
      "Turtleneck",
      "Bodysuit",
    ],
    words: [
      "shirt",
      "tee",
      "t-shirt",
      "top",
      "blouse",
      "polo",
      "tank",
      "turtleneck",
      "bodysuit",
      "button-down",
      "button down",
      "long sleeve",
      "short sleeve",
      "henley",
      "tunic",
      "jersey",
      "flannel",
      "corset",
      "bustier",
      "bandeau",
      "halter",
      "mock neck",
      "crewneck",
      "crew neck",
      "v-neck",
    ],
  },
  {
    category: "clothing",
    key: "bottoms",
    label: "Bottoms",
    offer: ["Jeans", "Pants", "Leggings", "Skirt", "Shorts", "Sweatpants"],
    words: [
      "pants",
      "jeans",
      "trousers",
      "shorts",
      "skirt",
      "leggings",
      "sweatpants",
      "joggers",
      "yoga pants",
      "slacks",
      "chinos",
      "sweats",
      "khakis",
      "cargos",
      "capris",
      "skort",
      "culottes",
    ],
  },
  {
    category: "clothing",
    key: "dresses",
    label: "Dresses and jumpsuits",
    offer: ["Dress", "Jumpsuit", "Romper"],
    words: [
      "dress",
      "sundress",
      "gown",
      "jumpsuit",
      "romper",
      "playsuit",
      "catsuit",
      "bodycon",
      "lbd",
      "sweater dress",
      "shirt dress",
      "slip dress",
      "wrap dress",
      "maxi dress",
      "midi dress",
      "mini dress",
      "cocktail dress",
      "matching set",
      "two piece",
      "two-piece",
      "two piece set",
      "two-piece set",
      "skirt set",
      "pants set",
      "co-ord",
    ],
  },
  {
    category: "clothing",
    key: "layers",
    label: "Layers and coats",
    offer: [
      "Sweater",
      "Jacket",
      "Coat",
      "Hoodie",
      "Cardigan",
      "Base layers",
      "Thermal top",
      "Fleece",
      "Blazer",
    ],
    words: [
      "sweater",
      "hoodie",
      "jacket",
      "coat",
      "raincoat",
      "parka",
      "puffer",
      "windbreaker",
      "poncho",
      "cardigan",
      "pullover",
      "fleece",
      "vest",
      "blazer",
      "suit",
      "shawl",
      "sweatshirt",
      "thermal",
      "base layer",
      "long johns",
      "heattech",
      "quarter zip",
      "quarter-zip",
      "half zip",
      "half-zip",
      "zip up",
      "zip-up",
      "shacket",
      "bomber",
      "trench",
      "anorak",
      "peacoat",
      "overcoat",
      "bolero",
      "shrug",
      "kimono",
      "duster",
      "cape",
      "super puff",
      "snowsuit",
      "snow pants",
      "ski pants",
      "bib",
    ],
  },
  {
    category: "clothing",
    key: "swim",
    label: "Swim and active",
    offer: ["Swimsuit", "Cover-up", "Workout clothes"],
    words: [
      "swimsuit",
      "bikini",
      "bathing suit",
      "trunks",
      "cover-up",
      "cover up",
      "coverup",
      "rash guard",
      "workout",
      "activewear",
      "gym clothes",
      "tracksuit",
      "track suit",
      "sweatsuit",
      "sweat suit",
    ],
  },

  {
    category: "shoes",
    key: "shoes",
    label: null,
    offer: [
      "Sneakers",
      "Boots",
      "Snow boots",
      "Heels",
      "Flats",
      "Sandals",
      "Slippers",
    ],
    words: [
      "dress shoe",
      "dress boot",
      "shoe",
      "boot",
      "sneaker",
      "sandal",
      "heel",
      "slipper",
      "flip flop",
      "loafer",
      "flats",
      "pump",
      "mule",
      "clog",
      "wedge",
      "stiletto",
      "moccasin",
      "bootie",
      "thigh high boot",
      "thigh-high boot",
      "knee high boot",
      "knee-high boot",
      "platforms",
      "slides",
      "slingback",
      "espadrille",
      "mary jane",
      "high top",
      "high-top",
      "insole",
    ],
  },

  {
    category: "accessories",
    key: "glasses",
    label: "Glasses and sunglasses",
    offer: [
      "Glasses",
      "Sunglasses",
      "Reading glasses",
      "Glasses case",
      "Lens cloth",
    ],
    words: [
      "glasses",
      "sunglasses",
      "prescription glasses",
      "prescription sunglasses",
      "readers",
      "lens cloth",
      "lens wipe",
    ],
  },
  {
    category: "accessories",
    key: "jewelry",
    label: "Jewelry",
    offer: ["Jewelry", "Earrings", "Necklace", "Watch"],
    words: [
      "jewelry",
      "jewellery",
      "necklace",
      "earring",
      "hoop",
      "stud",
      "pendant",
      "choker",
      "bangle",
      "anklet",
      "bracelet",
      "ring",
      "watch",
      "brooch",
      "cufflink",
    ],
  },
  {
    category: "accessories",
    key: "bags",
    label: "Bags",
    offer: ["Purse", "Tote", "Crossbody bag", "Clutch"],
    words: [
      "purse",
      "clutch",
      "handbag",
      "tote",
      "crossbody",
      "wristlet",
      "belt bag",
      "fanny pack",
      "evening bag",
      "shoulder bag",
      "satchel",
    ],
  },
  {
    category: "accessories",
    key: "warm",
    label: "Hats, gloves and scarves",
    offer: ["Hat", "Beanie", "Gloves", "Scarf", "Mittens"],
    words: [
      "hat",
      "beanie",
      "cap",
      "glove",
      "mitten",
      "scarf",
      "scarves",
      "earmuff",
      "ear warmer",
      "neck warmer",
      "gaiter",
      "balaclava",
      "headband",
    ],
  },
  {
    category: "accessories",
    key: "extras",
    label: "Belts and extras",
    offer: ["Belt", "Umbrella"],
    words: [
      "belt",
      "tie",
      "bow tie",
      "tie clip",
      "tie bar",
      "suspenders",
      "umbrella",
    ],
  },

  {
    category: "beauty",
    key: "hair-tools",
    label: "Hair tools",
    offer: [
      "Blow dryer",
      "Hairbrush",
      "Curling iron",
      "Straightener",
      "Hot comb",
      "Comb",
      "Curling wand",
      "Hot brush",
      "Diffuser",
      "Hair rollers",
      "Hot rollers",
      "Round brush",
      "Edge brush",
    ],
    words: [
      "hair dryer",
      "blow dryer",
      "hairdryer",
      "dryer",
      "dryer brush",
      "blowout brush",
      "diffuser",
      "concentrator",
      "curling iron",
      "curling wand",
      "curling tongs",
      "wand",
      "waver",
      "wave iron",
      "curler",
      "crimper",
      "hair roller",
      "hot roller",
      "velcro roller",
      "roller",
      "flexi rod",
      "perm rod",
      "curl rod",
      "heatless curls",
      "straightener",
      "flat iron",
      "hair iron",
      "pressing comb",
      "hot tools",
      "hot brush",
      "airwrap",
      "airstrait",
      "supersonic",
      "flexstyle",
      "dyson",
      "babyliss",
      "ghd",
      "revlon brush",
      "hairbrush",
      "hair brush",
      "brush",
      "detangling brush",
      "paddle brush",
      "boar bristle brush",
      "edge brush",
      "wig brush",
      "tangle teezer",
      "wet brush",
      "denman",
      "comb",
      "rat tail comb",
      "wide tooth comb",
      "hair pick",
      "hair scissors",
      "hair shears",
      "hair clippers",
    ],
  },
  {
    category: "beauty",
    key: "hair-care",
    label: "Hair products and accessories",
    offer: [
      "Hair ties",
      "Hairspray",
      "Dry shampoo",
      "Heat protectant",
      "Claw clip",
      "Hair clips",
      "Bobby pins",
      "Hair oil",
      "Hair gel",
      "Mousse",
      "Edge control",
      "Leave-in conditioner",
      "Scrunchies",
      "Bonnet",
      "Wig",
      "Wig cap",
    ],
    words: [
      "hairspray",
      "hair spray",
      "hair tie",
      "hair elastic",
      "hair rubber band",
      "hair band",
      "scrunchie",
      "hair clip",
      "claw clip",
      "sectioning clip",
      "snap clip",
      "barrette",
      "bobby pin",
      "hair pin",
      "hair bow",
      "hair ribbon",
      "hair net",
      "hairnet",
      "hair accessory",
      "hair accessories",
      "hair stuff",
      "hair things",
      "hair products",
      "hair product",
      "haircare",
      "hair care",
      "hair",
      "wig",
      "lace front",
      "wig cap",
      "wig glue",
      "wig grip",
      "wig spray",
      "wig stand",
      "wig care",
      "wig stuff",
      "lace glue",
      "glueless wig",
      "bald cap",
      "hair extension",
      "extensions",
      "clip-in",
      "clip in",
      "tape-in",
      "hair piece",
      "hairpiece",
      "hair topper",
      "braiding hair",
      "crochet hair",
      "hair bundles",
      "ponytail",
      "olaplex",
      "bonnet",
      "satin cap",
      "sleep cap",
      "durag",
      "hair wrap",
      "hair scarf",
      "hair bandana",
      "hair towel",
      "hair turban",
      "hair oil",
      "castor oil",
      "argan oil",
      "moroccan oil",
      "moroccanoil",
      "scalp oil",
      "hair serum",
      "hair mask",
      "hair cream",
      "hair butter",
      "hair grease",
      "hair wax",
      "hair powder",
      "hair perfume",
      "hair mist",
      "hair dye",
      "hair color",
      "root spray",
      "root touch up",
      "hair gel",
      "gel",
      "clip",
      "styling gel",
      "hold gel",
      "eco styler",
      "curl cream",
      "curl custard",
      "styling cream",
      "setting lotion",
      "wrap foam",
      "foam wrap",
      "hair foam",
      "pomade",
      "mousse",
      "dry shampoo",
      "heat protectant",
      "heat protection",
      "leave-in",
      "leave in conditioner",
      "detangler",
      "texture spray",
      "texturizing spray",
      "sea salt spray",
      "shine spray",
      "volume spray",
      "edge control",
      "edges",
    ],
  },
  {
    category: "beauty",
    key: "makeup",
    label: "Makeup",
    offer: [
      "Makeup bag",
      "Mascara",
      "Foundation",
      "Concealer",
      "Lipstick",
      "Lip gloss",
      "Eyeliner",
      "Eyeshadow",
      "Blush",
      "Makeup remover",
      "Setting spray",
      "Setting powder",
      "Makeup brushes",
      "Eyelash curler",
      "False lashes",
      "Tweezers",
    ],
    words: [
      "makeup",
      "make up",
      "makeup brush",
      "makeup sponge",
      "makeup wipe",
      "makeup remover",
      "makeup removing wipe",
      "makeup stuff",
      "cosmetics",
      "beauty products",
      "mascara",
      "foundation",
      "skin tint",
      "concealer",
      "corrector",
      "color corrector",
      "tinted moisturizer",
      "bb cream",
      "cc cream",
      "lipstick",
      "lip gloss",
      "lipgloss",
      "gloss",
      "lip oil",
      "lip combo",
      "lip liner",
      "lip pencil",
      "lip stain",
      "lip tint",
      "lip plumper",
      "lip kit",
      "liquid lipstick",
      "eyeliner",
      "eye liner",
      "liquid liner",
      "eye pencil",
      "eyeshadow",
      "eye shadow",
      "eyeshadow palette",
      "palette",
      "blush",
      "bronzer",
      "contour",
      "highlighter",
      "primer",
      "eye primer",
      "powder",
      "setting powder",
      "setting spray",
      "finishing spray",
      "fixing spray",
      "loose powder",
      "pressed powder",
      "banana powder",
      "face powder",
      "powder puff",
      "puff",
      "beauty blender",
      "blending sponge",
      "sponge",
      "lash",
      "lash glue",
      "lash curler",
      "lash serum",
      "false lashes",
      "falsies",
      "strip lashes",
      "individual lashes",
      "brow",
      "brow gel",
      "brow pencil",
      "brow pomade",
      "eyebrow pencil",
      "eyebrow",
      "eyebrow razor",
      "tweezers",
      "compact mirror",
      "hand mirror",
      "makeup mirror",
      "face glitter",
      "face gems",
      "body glitter",
      "fenty beauty",
      "rare beauty",
      "huda beauty",
      "maybelline",
      "covergirl",
      "nyx",
      "nars",
      "morphe",
      "tarte",
      "urban decay",
      "charlotte tilbury",
      "anastasia",
      "sephora",
    ],
  },
  {
    category: "beauty",
    key: "nails",
    label: "Nails",
    offer: ["Nail polish", "Nail file", "Nail clippers"],
    words: ["nail", "nail polish", "cuticle", "emery board", "press-on"],
  },
  {
    category: "beauty",
    key: "fragrance",
    label: "Fragrance",
    offer: ["Perfume"],
    words: ["perfume", "cologne", "fragrance", "body spray", "body mist"],
  },

  {
    category: "toiletries",
    key: "shower",
    label: "Shower",
    offer: [
      "Body wash",
      "Deodorant",
      "Toiletry bag",
      "Shower cap",
      "Towel",
      "Travel bottles",
      "Q-tips",
      "Tissues",
    ],
    words: [
      "deodorant",
      "cotton swab",
      "q-tip",
      "tissue",
      "kleenex",
      "feminine wash",
      "soap",
      "bar soap",
      "shower gel",
      "bubble bath",
      "bath bomb",
      "bath salt",
      "body wash",
      "body scrub",
      "loofah",
      "towel",
      "toiletry",
      "toiletries",
      "dopp kit",
      "wash bag",
    ],
  },
  {
    category: "toiletries",
    key: "hair-wash",
    label: "Shampoo and conditioner",
    offer: ["Shampoo", "Conditioner"],
    words: [
      "shampoo",
      "conditioner",
      "co-wash",
      "deep conditioner",
      "purple shampoo",
      "clarifying shampoo",
      "hair wash",
    ],
  },
  {
    category: "toiletries",
    key: "teeth",
    label: "Teeth",
    offer: ["Toothbrush", "Toothpaste", "Floss", "Mouthwash", "Retainer"],
    words: [
      "toothbrush",
      "toothbrush charger",
      "toothpaste",
      "floss",
      "floss pick",
      "water flosser",
      "mouthwash",
      "retainer",
      "night guard",
      "mouth guard",
      "aligner",
      "invisalign",
      "whitening strip",
      "tongue scraper",
    ],
  },
  {
    category: "toiletries",
    key: "skin",
    label: "Skin",
    offer: [
      "Sunscreen",
      "Face wash",
      "Moisturizer",
      "Lotion",
      "Lip balm",
      "Skincare",
      "Serum",
      "Toner",
      "Eye cream",
      "Face mask",
      "Cotton pads",
      "Face wipes",
      "Pimple patches",
    ],
    words: [
      "lotion",
      "body lotion",
      "hand lotion",
      "foot cream",
      "hand cream",
      "sunscreen",
      "sunblock",
      "spf",
      "after sun",
      "aloe",
      "self tanner",
      "tanning lotion",
      "tanning mitt",
      "tanning oil",
      "face wash",
      "facial wash",
      "cleanser",
      "face cleanser",
      "cleansing balm",
      "cleansing oil",
      "cleansing wipe",
      "micellar",
      "micellar water",
      "moisturizer",
      "face lotion",
      "face cream",
      "night cream",
      "day cream",
      "eye cream",
      "eye gel",
      "eye patch",
      "eye mask patch",
      "under eye patch",
      "face oil",
      "face mask",
      "facial",
      "clay mask",
      "sheet mask",
      "sleeping mask",
      "face scrub",
      "exfoliator",
      "exfoliating pad",
      "facial peel",
      "face mist",
      "facial spray",
      "thermal water",
      "setting mist",
      "rose water",
      "witch hazel",
      "retinol",
      "vitamin c serum",
      "hyaluronic acid",
      "niacinamide",
      "glycolic acid",
      "salicylic acid",
      "skincare",
      "skin care",
      "skin stuff",
      "skin products",
      "serum",
      "essence",
      "toner",
      "spot treatment",
      "acne cream",
      "acne patch",
      "pimple patch",
      "pimple cream",
      "blemish patch",
      "gua sha",
      "face roller",
      "jade roller",
      "ice roller",
      "face brush",
      "lip balm",
      "lip mask",
      "lip scrub",
      "chapstick",
      "chap stick",
      "carmex",
      "body butter",
      "body cream",
      "body oil",
      "baby oil",
      "shea butter",
      "cocoa butter",
      "coconut oil",
      "cerave",
      "cetaphil",
      "aquaphor",
      "vaseline",
      "petroleum jelly",
      "eucerin",
      "aveeno",
      "neutrogena",
      "la roche-posay",
      "kiehl's",
      "laneige",
      "sol de janeiro",
      "the ordinary",
      "cotton pad",
      "cotton round",
      "cotton ball",
      "wipe",
      "face wipe",
      "face towel",
      "washcloth",
    ],
  },
  {
    category: "toiletries",
    key: "shaving",
    label: "Shaving",
    offer: ["Razor", "Shaving cream"],
    words: [
      "razor",
      "trimmer",
      "shaving cream",
      "shave gel",
      "aftershave",
      "epilator",
      "wax strip",
    ],
  },
  {
    category: "toiletries",
    key: "period",
    label: "Period care",
    offer: ["Tampons", "Pads", "Panty liners"],
    words: ["tampon", "pad", "pantyliner", "menstrual cup", "period underwear"],
  },

  {
    category: "electronics",
    key: "chargers",
    label: "Chargers and cables",
    offer: [
      "Phone charger",
      "Portable charger",
      "Charging block",
      "Charging cable",
      "Laptop charger",
      "Watch charger",
      "Adapter",
      "Extension cord",
    ],
    words: [
      "charger",
      "ipad charger",
      "camera charger",
      "car charger",
      "charging station",
      "cable",
      "cord",
      "magsafe",
      "adapter",
      "plug",
      "converter",
      "power bank",
      "power strip",
      "battery",
      "usb",
    ],
  },
  {
    category: "electronics",
    key: "devices",
    label: "Devices",
    offer: [
      "iPhone",
      "Computer",
      "Laptop",
      "iPad",
      "Headphones",
      "AirPods",
      "Phone tripod",
      "Selfie stick",
      "Small light",
      "Camera",
      "Camera lens",
      "Memory card",
      "Kindle",
    ],
    words: [
      "phone",
      "laptop",
      "computer",
      "macbook",
      "ipad",
      "tablet",
      "headphone",
      "airpod",
      "earbud",
      "camera",
      "kindle",
      "e-reader",
      "speaker",
      "tripod",
      "selfie stick",
      "ring light",
      "gopro",
      "apple watch",
      "smart watch",
      "sd card",
      "memory card",
    ],
  },

  {
    category: "gear",
    key: "gear",
    label: null,
    offer: [
      "Water bottle",
      "Sleep mask",
      "Earplugs",
      "Travel pillow",
      "Laundry bag",
      "Steamer",
      "Lint roller",
      "Snacks",
      "Book",
      "Hand warmers",
    ],
    words: [
      "ski",
      "snowboard",
      "goggle",
      "helmet",
      "backpack",
      "daypack",
      "rucksack",
      "water",
      "water bottle",
      "travel mug",
      "hand warmer",
      "tent",
      "sleeping bag",
      "flashlight",
      "headlamp",
      "yoga mat",
      "pole",
      "cooler",
      "thermos",
      "blanket",
      "pillow",
      "pillowcase",
      "snowshoe",
      "sled",
      "book",
      "notebook",
      "journal",
      "ice scraper",
      "snow brush",
      "bag for wet things",
      "wet bag",
      "dry bag",
      "ziplock",
      "zip lock",
      "zip bag",
      "snack",
      "sleep mask",
      "eye mask",
      "earplug",
      "ear plug",
      "packing cube",
      "luggage tag",
      "beach towel",
      "playing card",
      "deck of card",
      "card game",
      "sewing kit",
      "stain remover",
    ],
  },

  {
    // Known, so that they are told apart in one breath, and of no kind.
    category: "other",
    key: "odds",
    label: null,
    offer: [],
    words: [
      "trash bag",
      "garbage bag",
      "plastic bag",
      "ziploc",
      "ziploc bag",
      "ziplock bag",
      "zip lock bag",
      "gum",
      "pack of gum",
      "candy",
      "mints",
      "wine opener",
      "bottle opener",
      "corkscrew",
      "bottle of wine",
      "red wine",
      "white wine",
      "bottle of champagne",
      "bottle of liquor",
      "dog food",
      "cat food",
      "dog treat",
      "lighter",
      "vape",
      "candle",
      "souvenir",
      "maple syrup",
      "postcard",
      "greeting card",
      "birthday card",
      "gift bag",
      "wrapping paper",
      "tape",
      "scissors",
      "stain remover",
      "sticky note",
    ],
  },
];

/**
 * Other names and misspellings for something that is offered, so typing
 * "nylons" or "pantyos" still offers Pantyhose and files it in the same place.
 */
const ALSO: Record<string, string[]> = {
  Pantyhose: [
    "panty hose",
    "pantyos",
    "pantyhoes",
    "pantihose",
    "pantyhouse",
    "nylons",
    "hose",
  ],
  Tights: ["tites", "opaque tights"],
  Shapewear: ["spanx", "shape wear", "body shaper", "girdle", "shaper"],
  Underwear: ["undies", "panties", "knickers", "under wear"],
  Bras: ["bra", "brassiere"],
  "Nipple covers": ["pasties", "nipple pasties"],
  "Fashion tape": ["boob tape", "body tape"],
  Pajamas: ["pjs", "pyjamas", "jammies"],
  "Blow dryer": ["hair dryer", "hairdryer", "blowdryer", "blow drier"],
  Straightener: [
    "flat iron",
    "flatiron",
    "hair straightener",
    "hair iron",
    "straightening iron",
  ],
  "Hot comb": ["pressing comb", "electric comb"],
  "Curling iron": ["curler", "hair curler"],
  "Curling wand": ["hair wand", "waver"],
  "Hot brush": ["blowout brush", "dryer brush", "straightening brush"],
  "Hair rollers": ["rollers", "velcro rollers", "flexi rods"],
  Hairbrush: ["hair brush", "brush"],
  "Hair ties": ["hair elastics", "ponytail holders", "hair bands"],
  Hairspray: ["hair spray"],
  "Heat protectant": ["heat protector", "heat protection", "heat spray"],
  "Hair gel": ["styling gel"],
  Mousse: ["hair mousse", "hair foam"],
  "Edge control": ["edges", "edge gel"],
  "Leave-in conditioner": ["leave-in", "leave in conditioner"],
  "Claw clip": ["claw clips", "jaw clip"],
  Bonnet: ["hair bonnet", "satin bonnet", "silk bonnet", "hair scarf"],
  Mascara: ["mascera"],
  "False lashes": ["lashes", "falsies", "eyelashes", "strip lashes"],
  "Makeup brushes": ["makeup brush", "brush set"],
  "Setting powder": ["loose powder", "face powder"],
  Medication: ["meds", "medicine", "medications", "pills", "prescriptions"],
  "Pain reliever": ["advil", "tylenol", "ibuprofen", "aspirin", "painkillers"],
  "Allergy medicine": ["allergy pills", "antihistamine", "benadryl"],
  "Pill organizer": ["pill case", "pill box"],
  "Motion sickness pills": ["dramamine"],
  Vitamins: ["multivitamin"],
  "Band-aids": ["bandaids", "bandages", "plasters"],
  Glasses: ["eyeglasses", "specs", "spectacles", "eye glasses"],
  Sunglasses: ["shades", "sunnies", "sun glasses"],
  "Reading glasses": ["readers"],
  "Contact lenses": ["contacts"],
  "Contact solution": ["saline", "lens solution"],
  "Toiletry bag": ["toiletries bag", "dopp kit", "toiletry kit", "wash bag"],
  Deodorant: ["antiperspirant", "deo"],
  "Face wash": ["cleanser", "face cleanser", "facial cleanser"],
  Moisturizer: ["face cream", "moisturiser", "face moisturizer"],
  Skincare: ["skin care"],
  "Face mask": ["sheet mask"],
  "Pimple patches": ["acne patches", "zit patches"],
  Sunscreen: ["sunblock", "spf"],
  "Lip balm": ["chapstick"],
  "Q-tips": ["q tips", "qtips", "cotton swabs"],
  "Cotton pads": ["cotton rounds"],
  "Face wipes": ["wipes"],
  "Makeup remover": [
    "make up remover",
    "makeup cleaner",
    "makeup wipes",
    "makeup remover wipes",
  ],
  Perfume: ["cologne", "fragrance"],
  Tampons: ["pads and tampons"],
  "Panty liners": ["pantyliners", "liners"],
  "Phone charger": ["charger", "phone cord"],
  "Portable charger": [
    "power bank",
    "portable charger block",
    "portable battery",
    "battery pack",
    "battery bank",
  ],
  "Charging block": [
    "charger block",
    "charging brick",
    "charger brick",
    "power brick",
    "power block",
    "charging cube",
    "wall charger",
    "wall plug",
  ],
  "Charging cable": [
    "cable",
    "charging cord",
    "charger cable",
    "charger cord",
    "usb cable",
    "usb cord",
    "usb-c cable",
    "usb c cable",
    "lightning cable",
    "lightning cord",
    "phone cable",
    "iphone cable",
  ],
  "Phone tripod": [
    "iphone tripod",
    "tall tripod",
    "mini tripod",
    "phone stand",
  ],
  "Small light": [
    "ring light",
    "selfie light",
    "phone light",
    "photo light",
    "video light",
    "led light",
    "clip on light",
  ],
  "Camera lens": ["camera lenses", "zoom lens"],
  Headphones: ["earbuds", "earphones"],
  Sneakers: ["tennis shoes", "trainers", "running shoes"],
  Heels: ["high heels", "pumps"],
  Sweater: ["jumper"],
  "Base layers": ["thermals", "long underwear", "long johns"],
  Swimsuit: ["bathing suit", "swim suit", "bikini"],
  Purse: ["handbag"],
  Earplugs: ["ear plugs"],
  "Sleep mask": ["eye mask"],
};

/**
 * When two words fit a name equally well, the more specific category wins:
 * a "ski hat" is an accessory before "ski" makes it gear.
 */
const TIE_ORDER: PackingCategory[] = [
  "documents",
  "health",
  "beauty",
  "electronics",
  "shoes",
  "accessories",
  "toiletries",
  "clothing",
  "gear",
  "other",
];

const literal = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const plain = (text: string) =>
  unglued(text).toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim();

/**
 * A name as a key, the same for one and for many: "Toothbrush" is on the list
 * when "Toothbrushes" is.
 */
export const nameKey = (name: string) =>
  plain(name)
    .replace(/(ss|sh|ch|x)es$/, "$1")
    .replace(/([^s])s$/, "$1");

const MATCHERS = PACKING_KINDS.map((kind, index) => {
  const phrases = [
    ...kind.words,
    ...kind.offer.flatMap((name) => [plain(name), ...(ALSO[name] ?? [])]),
  ];
  // Longest first, so "prescription glasses" is tried before "prescription".
  const longestFirst = [...new Set(phrases)].sort(
    (a, b) => b.length - a.length,
  );
  return {
    kind,
    rank: TIE_ORDER.indexOf(kind.category) * 100 + index,
    // Whole words only, with an optional plural: "pad" must not match "iPad".
    pattern: new RegExp(
      `(?<![\\w-])(${longestFirst.map(literal).join("|")})(?:s|es)?(?![\\w-])`,
      "gi",
    ),
  };
});

/**
 * What ends in a word the list knows and is something else: a shot glass is
 * no pair of glasses. It stays what it was called, under Other, because a
 * wrong guess is worse than none.
 */
const SOMETHING_ELSE = new RegExp(
  `(?<![\\w-])(?:${[
    "(?:binder|chip|paper|money|bag|bulldog|chair) clip",
    "(?:energy|ice|cooling|silica) gel",
    "(?:shot|wine|champagne|beer|drinking|pint|cocktail|martini|whiske?y|magnifying|hour|stained|sea|stemless|juice|water|blown|looking) glass",
    "(?:knee|elbow|mouse|note|legal|shoulder|sticky|puppy|sketch|writing|launch) pad",
    "(?:dish|dishwasher|laundry) (?:soap|detergent)",
    "(?:tea|dish|kitchen|paper|bar) towel",
    "(?:kitchen|paint|scrub|dish|toilet|pastry|basting|wire|grill|cleaning|bottle|snow) (?:brush|sponge)",
    "(?:paint|lint|foam|dough) roller",
    "(?:cheese|cream) puff",
    "(?:bubble|magic|fairy|toy) wand",
    "(?:posture|spell) corrector",
    "(?:baking|protein|curry|chil[ei]|cocoa|garlic|milk|washing) powder",
    "(?:olive|truffle|cooking|motor|vegetable|lamp|chil[ei]|chain|engine) oil",
    "(?:ice|maple|whipped|sour|heavy|coffee|pastry|irish) cream",
    "cream cheese",
    "(?:peanut|apple|almond|maple|cookie|garlic|honey) butter",
    "(?:birthday|greeting|christmas|holiday|thank[ -]you|valentine'?s?|playing|trading|pok[eé]mon|recipe|place) card",
    "(?:teddy|stuffed|gummy) bear",
    "(?:snow|crystal|christmas|holiday) (?:globe|ornament)",
  ].join("|")})(?:s|es)?(?![\\w-])`,
  "gi",
);

/** Whether a name only sounds like something the list knows. */
export const isSomethingElse = (name: string): boolean => {
  const text = plain(name);
  return (
    [...text.matchAll(SOMETHING_ELSE)].length > 0 &&
    fileItem(name).kind === null
  );
};

function bestKind(
  name: string,
  within?: PackingCategory,
): PackingKind | undefined {
  const text = plain(name);
  const found = MATCHERS.flatMap(({ kind, rank, pattern }) =>
    within && kind.category !== within
      ? []
      : [...text.matchAll(pattern)].map((match) => ({
          kind,
          rank,
          length: match[1].length,
          from: match.index,
          to: match.index + match[0].length,
        })),
  );
  // What clothes are made of or look like comes before what they are, so a
  // "blush pink dress" is no makeup.
  const worn = found.find(({ kind, to }) => isWorn(kind) && to === text.length);
  const others = [...text.matchAll(SOMETHING_ELSE)].map((match) => ({
    length: match[0].length,
    from: match.index,
    to: match.index + match[0].length,
  }));
  return found
    .filter(
      ({ from, to, length }) =>
        !others.some(
          (other) =>
            from >= other.from && to <= other.to && length < other.length - 2,
        ),
    )
    .filter(
      ({ kind, to }) =>
        !worn ||
        to > worn.from ||
        // "Dress shoes" and a "sweater dress" are said with two of these.
        (CLOTHES.has(kind.category) && CLOTHES.has(worn.kind.category)),
    )
    .sort((a, b) => b.length - a.length || a.rank - b.rank)
    .at(0)?.kind;
}

/** What a thing looks like and is made of, which is no thing by itself. */
const LOOK =
  "(?:(?:light|dark|bright|hot|baby|royal|neon|dusty)[ -])?(?:black|white|off[ -]white|cream|ivory|beige|tan|brown|chocolate|camel|nude|gr[ae]y|charcoal|silver|gold|rose gold|red|burgundy|maroon|wine|pink|orange|yellow|green|olive|sage|blue|navy|teal|purple|lavender|plum|leopard|cheetah|zebra|plaid|striped|floral|animal print|leather|suede|denim|velvet|satin|silk|lace|mesh|sequin|sheer|cashmere|wool|cotton|linen|knit|cable knit|ribbed|faux fur|fur|furry|fuzzy|quilted|sparkly|glitter)";
const SIZE =
  "(?:big|little|small|mini|tall|short|long|old|new|good|nice|comfy|cute|warm|favou?rite|other|cropped|oversized|fitted|skinny|baggy|designer|everyday|crop|graphic|high[ -]waisted|wide[ -]leg|straight[ -]leg|flared?|boot ?cut|mom|boyfriend|chunky|platform|ankle|strappy|strapless|backless|ski|snow|snowboard|winter|summer|workout|gym|running|hiking|rain|long sleeve|short sleeve|dressy|evening)";
/** Nothing but looks: "big black". */
const ONLY_LOOKS = new RegExp(`^(?:(?:${LOOK}|${SIZE})(?: |$))*$`);
const LOOK_IN_FRONT = new RegExp(`^(?:${LOOK}|${SIZE}) (?=\\S)`);
/** Whether a thing of its own can start with this: "red" in "red heels". */
export const isLook = (word: string) =>
  new RegExp(`^${LOOK}$`).test(plain(word));

const kindAt = (category: PackingCategory, key: string) =>
  PACKING_KINDS.find((kind) => kind.category === category && kind.key === key);

/** "Uggs" are boots and "Levi's" are jeans, with nothing else said. */
function kindOfBrand(said: SaidBrand | null): PackingKind | undefined {
  if (!said?.means) return undefined;
  const [slot, words] = said.means;
  return slot === "bag" ? kindAt("accessories", "bags") : bestKind(words);
}

/** "Coach bag" and "little black bag", but not a "trash bag". */
function isPlainBag(text: string): boolean {
  const before = /^(.*?) ?bags?$/.exec(text)?.[1];
  if (before === undefined) return false;
  const brand = brandEnding(before);
  return ONLY_LOOKS.test(brand ? brand.before : before);
}

/** A kind the words of the list don't say, by brand or as a bag. */
const saidOtherwise = (name: string): PackingKind | undefined =>
  isPlainBag(plain(name))
    ? kindAt("accessories", "bags")
    : kindOfBrand(brandEnding(name));

/** "Skims", or "my black Skims": something to wear, and not said what. */
const isSomethingWorn = (name: string) => {
  const brand = brandEnding(name);
  return brand?.sellsClothes === true && ONLY_LOOKS.test(brand.before);
};
const CLOTHES = new Set<PackingCategory>(["clothing", "shoes"]);
/** Not bags and glasses: a "makeup bag" holds makeup. */
const WORN_KINDS = new Set(["warm", "jewelry", "extras"]);
const isWorn = ({ category, key }: PackingKind) =>
  CLOTHES.has(category) || (category === "accessories" && WORN_KINDS.has(key));

/**
 * Whether a name ends in something the list knows, which is what says what a
 * thing is: "phone charger" is one, and "black" or "charger case" is not.
 */
export function isKnownThing(name: string): boolean {
  const text = plain(name);
  return (
    MATCHERS.some(({ pattern }) =>
      [...text.matchAll(pattern)].some(
        ({ index, 0: found }) => index + found.length === text.length,
      ),
    ) ||
    isPlainBag(text) ||
    brandEnding(text)?.means !== undefined ||
    isSomethingWorn(text)
  );
}

/** Whether the whole name is one the list knows, with nothing added to it. */
export function isKnownName(name: string): boolean {
  const text = plain(name);
  return (
    MATCHERS.some(({ pattern }) =>
      [...text.matchAll(pattern)].some(({ 0: found }) => found === text),
    ) || brandEnding(text)?.before === ""
  );
}

/** The same with its colors, its size and its brand in front of it. */
export function isDescribedName(name: string): boolean {
  let text = plain(name);
  for (let before = ""; before !== text; ) {
    if (isKnownName(text)) return true;
    before = text;
    text = withoutBrand(text).replace(LOOK_IN_FRONT, "");
  }
  return false;
}

/**
 * Files a thing from its name, so nobody has to pick a category. The words
 * that fit most of the name win: "prescription glasses" are glasses, not
 * medication, and "hair dryer" is a hair tool before "hair" is anything else.
 */
export function fileItem(name: string): {
  category: PackingCategory;
  kind: string | null;
} {
  const kind = bestKind(name) ?? saidOtherwise(name);
  if (kind) return { category: kind.category, kind: kind.key };
  return { category: isSomethingWorn(name) ? "clothing" : "other", kind: null };
}

/**
 * Which kind a thing is inside the category it is filed under, which the
 * person may have changed by hand. Null when the name gives no clue.
 */
export function kindOf(
  name: string,
  category: PackingCategory,
): PackingKind | null {
  const otherwise = saidOtherwise(name);
  const kind =
    bestKind(name, category) ??
    (otherwise?.category === category ? otherwise : undefined);
  return kind?.label ? kind : null;
}

/** The kinds of a category, in the order their headings are shown. */
export function kindsOf(category: PackingCategory): PackingKind[] {
  return PACKING_KINDS.filter((kind) => kind.category === category);
}

const OFFERS = PACKING_KINDS.flatMap((kind) =>
  kind.offer.map((name) => ({
    name,
    plain: plain(name),
    also: ALSO[name] ?? [],
  })),
);

/** Does any word of the text start with what was typed? */
export const startsAWord = (text: string, typed: string) =>
  text.split(/[\s-]+/).some((word) => word.startsWith(typed));

/**
 * What to offer for the few letters typed so far, best guess first: names
 * that start with them, then names with a word that does, then names known
 * by another word that does ("nyl" offers Pantyhose).
 */
export function suggestPacking(typed: string, limit = 5): string[] {
  const query = plain(typed);
  if (query.length < 2) return [];
  const scored = OFFERS.flatMap((offer) => {
    if (offer.plain === query) return [];
    const score = offer.plain.startsWith(query)
      ? 0
      : startsAWord(offer.plain, query)
        ? 1
        : offer.also.some((other) => other.startsWith(query))
          ? 2
          : offer.also.some((other) => startsAWord(other, query))
            ? 3
            : -1;
    return score === -1 ? [] : [{ name: offer.name, score }];
  });
  return [
    ...new Set(
      scored.sort((a, b) => a.score - b.score).map((offer) => offer.name),
    ),
  ].slice(0, limit);
}
