/**
 * The app's one icon set.
 *
 * General icons come from lucide-react. The ones lucide does not have are
 * drawn here on lucide's own grid (24 by 24, round caps, no fill), and made
 * with lucide's own factory, so both kinds take the same props and can sit in
 * the same `LucideIcon` slot:
 *
 *   import { Dress, iconFor, SLOT_ICONS } from "@/components/icons";
 *   <Dress size={20} />
 *   const Icon = iconFor("blow dryer"); <Icon size={18} />
 *
 * Every drawing in this file was made for this app.
 */
import {
  Armchair,
  Backpack,
  Bandage,
  Banknote,
  Bath,
  BatteryCharging,
  BedDouble,
  Bike,
  Bird,
  Bone,
  BookOpen,
  BriefcaseMedical,
  Bubbles,
  Bus,
  CableCar,
  Camera,
  Car,
  Cat,
  Coffee,
  Cookie,
  CreditCard,
  createLucideIcon,
  Dog,
  Droplet,
  Dumbbell,
  Eye,
  Fish,
  Flashlight,
  Footprints,
  Gem,
  Gift,
  Glasses,
  GlassWater,
  Handbag,
  Headphones,
  HeartHandshake,
  KeyRound,
  Laptop,
  type LucideIcon,
  Luggage,
  MapPin,
  Martini,
  Moon,
  MountainSnow,
  Music,
  Package,
  PawPrint,
  Pill,
  Plane,
  Plug,
  Rabbit,
  Scissors,
  Ship,
  Shirt,
  ShoppingBag,
  ShowerHead,
  Smartphone,
  SoapDispenserDroplet,
  Sparkles,
  SprayCan,
  Sun,
  Tent,
  Ticket,
  Toothbrush,
  TrainFront,
  Turtle,
  Umbrella,
  Utensils,
  Wallet,
  Watch,
  Waves,
  Wheat,
  Wine,
} from "lucide-react";

type Dot = { cx: number; cy: number; r: number };

/** Path data and circles become one icon that behaves like lucide's. */
function draw(name: string, ...parts: (string | Dot)[]): LucideIcon {
  return createLucideIcon(
    name,
    parts.map((part, index) =>
      typeof part === "string"
        ? ["path", { d: part, key: `p${index}` }]
        : ["circle", { ...part, key: `c${index}` }],
    ),
  );
}

// ---------------------------------------------------------------------------
// Clothes
// ---------------------------------------------------------------------------

export const Dress = draw(
  "dress",
  "M9.5 3v3.5L8 9.5l1.5 2.5L6 21h12l-3.5-9L16 9.5l-1.5-3V3",
  "M9.5 12h5",
);
export const Coat = draw(
  "coat",
  "M9 3 4.5 5.5 3 15h3l1-5v11h10V10l1 5h3L19.5 5.5 15 3l-3 4.5z",
  "M12 7.5V21",
);
export const Sweater = draw(
  "sweater",
  "M9 4 4.5 6.5 3 15h3l1-4.5V19h10v-8.5l1 4.5h3l-1.5-8.5L15 4c-.6 1.6-5.4 1.6-6 0z",
  "M7 16.5h10",
);
export const TankTop = draw(
  "tank-top",
  "M8.5 3v3.5C8.5 8 7 9 6 9.5V21h12V9.5c-1-.5-2.5-1.5-2.5-3V3",
  "M8.5 5c.8 2.2 6.2 2.2 7 0",
);
export const Skirt = draw("skirt", "M7.5 4h9v3l3 13h-15l3-13z", "M7.5 7h9");
export const Pants = draw(
  "pants",
  "M7 3.5h10L18.5 21h-5L12 9l-1.5 12h-5z",
  "M6.8 6.5h10.4",
);
export const Tights = draw(
  "tights",
  "M8 3.5h8l-.5 9L14 21h-1.8L12 9.5 11.8 21H10l-1.5-8.5z",
  "M8 6h8",
);
export const Bra = draw(
  "bra",
  "M6.5 3.5v5",
  "M17.5 3.5v5",
  "M3 13c0-2.6 1.5-4.5 3.5-4.5 2.2 0 5 2 5.5 5 .5-3 3.3-5 5.5-5 2 0 3.5 1.9 3.5 4.5v2c-5.5 1.8-12.5 1.8-18 0z",
);
export const Underwear = draw(
  "underwear",
  "M3.5 6.5h17v4c-3.8.5-6.5 3.5-7 8h-3c-.5-4.5-3.2-7.5-7-8z",
  "M3.5 9h17",
);
export const Shapewear = draw(
  "shapewear",
  "M8.5 3v3.5L7 9.5l1 5-2 2.5c2.5.5 4 2 4.5 4h3c.5-2 2-3.5 4.5-4l-2-2.5 1-5-1.5-3V3",
  "M8.5 5.5c1 2 6 2 7 0",
  "M8.3 12h7.4",
);
export const Swimsuit = draw(
  "swimsuit",
  "M6.5 3.5 5 9c1.8 1.5 4.7 1.5 6 0l1-2 1 2c1.3 1.5 4.2 1.5 6 0l-1.5-5.5",
  "M5.5 14h13l-1 2.5c-2.2.4-3.5 1.8-4 4h-3c-.5-2.2-1.8-3.6-4-4z",
);
export const Sock = draw(
  "sock",
  "M9 3.5h6V12l3.6 3a3.2 3.2 0 0 1-2 5.7c-1.8 0-3.6-.6-5.1-1.6-2-1.3-2.5-2.6-2.5-4.6z",
  "M9 7h6",
);

// ---------------------------------------------------------------------------
// Shoes
// ---------------------------------------------------------------------------

export const Boot = draw(
  "boot",
  "M8 3.5h6.5V13c2.5 1 5.5 1.4 5.5 4v3.5H8z",
  "M8 17.5h12",
);
export const Heel = draw(
  "heel",
  "M3.5 7.5c2 4 5 6.5 9 8 3 1 6 1.2 8 3v2h-8c-2 0-3.2-1.6-5-3.5l-2-2.2v5.7h-2z",
);
export const Sneaker = draw(
  "sneaker",
  "M3 11.5V19h18v-.5c0-2-2.3-2.5-4.5-3l-7-1.5-3-3z",
  "M3 16h10",
  "M10.5 12.6 9.2 14",
  "M13 13.6 11.7 15",
);
export const FlatShoe = draw(
  "flat-shoe",
  "M3 14.5c3 0 4.5-2 7-2 2 2.5 6 3 9 3.5 1.2.2 2 1 2 2V19H3z",
);

// ---------------------------------------------------------------------------
// Accessories
// ---------------------------------------------------------------------------

export const Beanie = draw(
  "beanie",
  "M5.5 15v-2.5a6.5 6.5 0 0 1 13 0V15",
  "M4.5 15h15v4.5h-15z",
  "M9.5 15v4.5",
  "M14.5 15v4.5",
  { cx: 12, cy: 4.5, r: 1.5 },
);
export const Hat = draw(
  "hat",
  "M2.5 16c2 2 17 2 19 0-1-1-3-1.5-4.5-1.7V11a5 5 0 0 0-10 0v3.3c-1.5.2-3.5.7-4.5 1.7z",
  "M7 12.5c2 1 8 1 10 0",
);
export const Scarf = draw(
  "scarf",
  "M7 20.5V8a5 5 0 0 1 10 0v12.5h-3.5v-12a1.5 1.5 0 0 0-3 0v12z",
  "M7 17h3.5",
  "M13.5 17H17",
);
export const Mitten = draw(
  "mitten",
  "M7.5 20.5v-4L6 11.8a1.7 1.7 0 0 1 3.2-1.1l.3 1V7.5a3.5 3.5 0 0 1 7 0v13z",
  "M7.5 17.5h9",
);
export const Belt = draw(
  "belt",
  "M2.5 9.5h19v5h-19z",
  "M8.5 7.5h6v9h-6z",
  "M11.5 12h5",
);
export const Sunglasses = draw(
  "sunglasses",
  "M3.5 9h17",
  "M5 9v3a2.8 2.8 0 0 0 5.6 0c0-.9.6-1.5 1.4-1.5s1.4.6 1.4 1.5a2.8 2.8 0 0 0 5.6 0V9",
);
export const Necklace = draw(
  "necklace",
  "M5 3.5c0 6 3 10 7 10s7-4 7-10",
  "m12 13.5-2 3.2 2 3.3 2-3.3z",
);

// ---------------------------------------------------------------------------
// Hair, beauty and the bathroom
// ---------------------------------------------------------------------------

export const Hair = draw(
  "hair",
  "M12 3.5A4.8 4.8 0 0 1 16.8 8.3c0 4.2-1.3 6.3-1.3 10.2",
  "M12 3.5A4.8 4.8 0 0 0 7.2 8.3c0 4.2 1.3 6.3 1.3 10.2",
  "M9.2 9.5c1.6.6 4 .6 5.6 0",
);
export const BlowDryer = draw(
  "blow-dryer",
  { cx: 8.5, cy: 9, r: 4.5 },
  { cx: 8.5, cy: 9, r: 1.2 },
  "M12.6 7 20.5 5v8l-7.9-2",
  "M6.6 13.1 8 20.5h3l.6-7.2",
);
export const Hairbrush = draw(
  "hairbrush",
  "M12 2.8c2.6 0 4.2 2.2 4.2 5.2s-1.6 5.5-4.2 5.5S7.8 11 7.8 8 9.4 2.8 12 2.8z",
  "M11 13.3V20a1 1 0 0 0 2 0v-6.7",
  "M10.3 6.5h3.4",
  "M10.3 9.5h3.4",
);
export const Lipstick = draw(
  "lipstick",
  "M8.5 13h7v8h-7z",
  "M10 13V8l4-3v8",
  "M8.5 16h7",
);
export const Razor = draw(
  "razor",
  "M4.5 5.5 15 3.5l1 4-10.5 2z",
  "m11.5 8.6 5 11.9",
);
export const Deodorant = draw(
  "deodorant",
  "M8 8.5h8V20a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1z",
  "M9 8.5V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v3.5",
  "M8 12.5h8",
);
export const Perfume = draw(
  "perfume",
  "M8 10h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z",
  "M10 10V7h4v3",
  "M9.5 3.5h5V7h-5z",
);
export const Towel = draw(
  "towel",
  "M6 3.5h12v17H6z",
  "M6 7h12",
  "M6 16h12",
  "M6 18.2h12",
);

// ---------------------------------------------------------------------------
// Papers, bags and where things go
// ---------------------------------------------------------------------------

export const Passport = draw(
  "passport",
  "M6 3.5h11a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H6z",
  { cx: 12, cy: 10, r: 3 },
  "M9.5 16.5h5",
);
export const Suitcase = draw(
  "suitcase",
  "M5.5 8.5h13A1.5 1.5 0 0 1 20 10v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18v-8a1.5 1.5 0 0 1 1.5-1.5z",
  "M9 8.5V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2.5",
  "M9 12.5v4",
  "M15 12.5v4",
);
export const Pouch = draw(
  "pouch",
  "M4 9.5h16L19 19a1 1 0 0 1-1 .9H6a1 1 0 0 1-1-.9z",
  "M4 9.5c2-3.4 14-3.4 16 0",
  "M12 7v2.5",
);
export const Pocket = draw(
  "pocket",
  "M5 4.5h14V14a7 7 0 0 1-14 0z",
  "M5 8.5h14",
);
export const Hanger = draw(
  "hanger",
  "M12 8.5v-.9a2.1 2.1 0 1 0-2.1-2.1",
  "m12 8.5 8.3 6.2a1.3 1.3 0 0 1-.8 2.3h-15a1.3 1.3 0 0 1-.8-2.3z",
);
export const DressForm = draw(
  "dress-form",
  "M10.5 3.5h3",
  "M10.5 3.5c0 2-4 3-4 6.2 0 2 1 3 1.5 4.8h8c.5-1.8 1.5-2.8 1.5-4.8 0-3.2-4-4.2-4-6.2",
  "M12 14.5V20",
  "M8.5 20.5h7",
);

// ---------------------------------------------------------------------------
// Pets
// ---------------------------------------------------------------------------

export const LitterBox = draw(
  "litter-box",
  "M3 10h18l-2 9.5H5z",
  "M7.5 10c.5-2 2-3 4.5-3s4 1 4.5 3",
  "M9 14.5h.01",
  "M12.5 16h.01",
  "M15 13.8h.01",
);
export const PetBowl = draw(
  "pet-bowl",
  "M3.5 13.5h17l-1.5 6H5z",
  "M7 13.5a2.5 2.5 0 0 1 5 0",
  "M12 13.5a2.5 2.5 0 0 1 5 0",
);
export const Leash = draw(
  "leash",
  { cx: 7, cy: 6.5, r: 3 },
  "M9.2 8.6c3 2.5 8 3 8.3 8.4",
  "M15.5 17h4v3.5h-4z",
);
export const PetCarrier = draw(
  "pet-carrier",
  "M4 9a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v10H4z",
  "M9 6V4h6v2",
  "M8 10.5h8V19H8z",
  "M10.7 10.5V19",
  "M13.3 10.5V19",
);

// ---------------------------------------------------------------------------
// Lookups: the right icon for each thing the app already names
// ---------------------------------------------------------------------------

/** The four areas of the bottom bar, as screen D draws them. */
/**
 * A soft colour for each thing, worn by its icon. Put one beside `icon-tile`
 * (a soft tile behind the icon) or `icon-ink` (the icon alone), both from the
 * theme: `<span className={`icon-tile ${PACKING_TINTS.shoes}`}>`. Red and
 * teal are left out on purpose: they mean "still to do" and "done".
 */
export const AREA_TINTS = {
  plan: "tint-indigo-600",
  outfits: "tint-pink-600",
  packing: "tint-amber-600",
  todos: "tint-sky-600",
} as const;

export const PLAN_TINTS = {
  travel: "tint-sky-600",
  lodging: "tint-violet-600",
  food: "tint-orange-600",
  activity: "tint-emerald-600",
  photo: "tint-pink-600",
  downtime: "tint-amber-600",
  other: "tint-stone-500",
} as const;

export const PACKING_TINTS = {
  documents: "tint-amber-600",
  clothing: "tint-indigo-600",
  shoes: "tint-orange-600",
  accessories: "tint-violet-600",
  beauty: "tint-pink-600",
  toiletries: "tint-cyan-600",
  health: "tint-emerald-600",
  electronics: "tint-blue-600",
  gear: "tint-lime-600",
  other: "tint-stone-500",
} as const;

export const AREA_ICONS = {
  outfits: Hanger,
  packing: Suitcase,
} satisfies Record<string, LucideIcon>;

/** One per part of an outfit, keyed like the outfits feature's slots. */
export const SLOT_ICONS = {
  beauty: Hair,
  layer: Coat,
  dress: Dress,
  top: Shirt,
  bottom: Pants,
  under: Tights,
  shoes: Heel,
  bag: Handbag,
  accessory: Necklace,
  extra: Package,
} satisfies Record<string, LucideIcon>;

/** One per packing category, keyed like the packing feature's categories. */
export const PACKING_ICONS = {
  documents: Passport,
  clothing: Hanger,
  shoes: Sneaker,
  accessories: Sunglasses,
  beauty: Lipstick,
  toiletries: Toothbrush,
  health: Pill,
  electronics: Plug,
  gear: Backpack,
  other: Package,
} satisfies Record<string, LucideIcon>;

/** One per kind of plan, keyed like an activity's category. */
export const PLAN_ICONS = {
  travel: Car,
  lodging: BedDouble,
  food: Utensils,
  activity: Ticket,
  photo: Camera,
  downtime: Armchair,
  other: MapPin,
} satisfies Record<string, LucideIcon>;

/** Ways of getting somewhere. */
export const TRAVEL_ICONS = {
  drive: Car,
  train: TrainFront,
  flight: Plane,
  bus: Bus,
  ferry: Ship,
  walk: Footprints,
  bike: Bike,
  gondola: CableCar,
} satisfies Record<string, LucideIcon>;

/** Who or what is coming, or staying home with a sitter. */
export const PET_ICONS = {
  cat: Cat,
  dog: Dog,
  rabbit: Rabbit,
  bird: Bird,
  fish: Fish,
  reptile: Turtle,
  other: PawPrint,
} satisfies Record<string, LucideIcon>;

// Checked top to bottom, so the specific comes before the general: "hair
// dryer" before "hair", "snow boots" before "snow", "cat food" before "cat".
const BY_NAME: [RegExp, LucideIcon][] = [
  // Pets
  [/litter/, LitterBox],
  [
    /\b(pet|cat|dog|rabbit|bunny|kitten|puppy) (food|bowl|dish|treats?)|kibble/,
    PetBowl,
  ],
  [/leash|harness|collar/, Leash],
  [/carrier|crate|kennel/, PetCarrier],
  [/\bhay\b|pellets/, Wheat],
  [/sitter|boarding/, HeartHandshake],
  [/\bchews?\b|\bbones?\b/, Bone],
  [/\bcats?\b|kitten/, Cat],
  [/\bdogs?\b|puppy/, Dog],
  [/rabbit|bunny/, Rabbit],
  [/\bpets?\b/, PawPrint],
  // Small bags, before the beauty and bathroom words they share
  [/toiletry bag|makeup bag|make-up bag|dopp|pouch|cosmetic bag/, Pouch],
  // Teeth, before "brush"
  [/tooth|floss|mouthwash|retainer|night ?guard/, Toothbrush],
  // Hair and beauty
  [
    /blow ?dry|hair ?dry|dryer|curling|straighten|flat iron|hot tools?/,
    BlowDryer,
  ],
  [/brush|\bcomb\b/, Hairbrush],
  [/hair ?(tie|clip|pin|band|spray|gel|oil)|scrunchie|bobby|\bwigs?\b/, Hair],
  [
    /lipstick|\blips?\b|gloss|makeup|make-up|mascara|foundation|concealer|blush|eyeliner|eyeshadow|\bnails?\b/,
    Lipstick,
  ],
  [/perfume|cologne|fragrance/, Perfume],
  [
    /skin ?care|serum|moisturi[sz]er|cleanser|face wash|toner|retinol/,
    Sparkles,
  ],
  // Bathroom
  [/razor|shav/, Razor],
  [/deodorant|antiperspirant/, Deodorant],
  [/sunscreen|\bspf\b|sunblock/, Sun],
  [
    /shampoo|conditioner|lotion|body wash|soap|saniti[sz]er/,
    SoapDispenserDroplet,
  ],
  [/spray/, SprayCan],
  [/tampon|\bpads?\b|\bliners?\b|period|menstrual/, Droplet],
  [/\bcontacts?\b|contact lens|eye drops|saline/, Eye],
  [/towel|washcloth|\brobe\b/, Towel],
  [/shower/, ShowerHead],
  [/bubble/, Bubbles],
  [/scissors|tweezers|clippers|nail file/, Scissors],
  // Health
  [/first aid|band-?aid|bandage|plaster/, Bandage],
  [/health kit|med kit/, BriefcaseMedical],
  [
    /medic|\bmeds\b|\bpills?\b|vitamin|supplement|prescription|ibuprofen|advil|tylenol|allerg|inhaler|melatonin|birth control|antacid/,
    Pill,
  ],
  // Underneath, before the clothes they share words with
  [/tights|pantyhose|panty ?hose|stockings?|hosiery|nylons/, Tights],
  [
    /shapewear|spanx|bodysuit|body shaper|slip shorts?|waist trainer|\bslip\b(?! (dress|skirt))/,
    Shapewear,
  ],
  [/\bbras?\b|bralette|nipple covers?|pasties/, Bra],
  [
    /underwear|underpants|undies|panties|panty|\bbriefs?\b|thong|boxers?|knickers/,
    Underwear,
  ],
  [/swim|bikini|bathing suit|one-piece/, Swimsuit],
  [
    /pyjama|pajama|\bpjs?\b|nightgown|nightie|sleepwear|sleep ?shirt|loungewear/,
    Moon,
  ],
  [/\bsocks?\b/, Sock],
  // Shoes
  [/\bboots?\b|booties?/, Boot],
  [/\bheels?\b|\bpumps\b|stiletto|wedges?/, Heel],
  [/sneakers?|trainers?|running shoes|tennis shoes/, Sneaker],
  [
    /\bflats?\b|loafers?|sandals?|slippers?|\bmules?\b|\bslides?\b|\bshoes?\b/,
    FlatShoe,
  ],
  // Accessories
  [/sunglasses|\bshades\b/, Sunglasses],
  [/glasses|readers/, Glasses],
  [/beanie|toque|knit hat|beret|ear ?muffs/, Beanie],
  [/\bhats?\b|\bcaps?\b|visor|fedora/, Hat],
  [/scarf|scarves|shawl|pashmina/, Scarf],
  [/gloves?|mittens?/, Mitten],
  [/\bbelts?\b/, Belt],
  [/\bwatch\b/, Watch],
  [/necklace|pendant|\bchain\b|choker/, Necklace],
  [/earrings?|bracelet|\brings?\b|jewel|bangle|brooch/, Gem],
  // Bags
  [/backpack|rucksack|day ?pack/, Backpack],
  [/suitcase|carry-?on|luggage|duffel|duffle|weekender/, Luggage],
  [/garment bag|hanger/, Hanger],
  [/\btote\b|shopping bag/, ShoppingBag],
  [/purse|clutch|handbag|crossbody|\bbags?\b/, Handbag],
  [/wallet/, Wallet],
  // Electronics, before "top" can claim a laptop
  [/charger|power bank|battery/, BatteryCharging],
  [/adapter|adaptor|\bplug\b|cable|\bcord\b/, Plug],
  [/headphones|earbuds|airpods/, Headphones],
  [/phone/, Smartphone],
  [/laptop|computer|ipad|tablet/, Laptop],
  [/camera|gopro|tripod/, Camera],
  // Clothes
  [/\bdress(es)?\b(?! (shirt|pants|shoes|socks))|gown|jumpsuit|romper/, Dress],
  [/skirt/, Skirt],
  [/coat|jacket|blazer|puffer|parka|cardigan|\bvest\b|\bcape\b/, Coat],
  [/sweater|jumper|hoodie|sweatshirt|pullover|turtleneck|fleece/, Sweater],
  [/\btanks?\b|\bcamis?\b|camisole|thermal|base layer/, TankTop],
  [/pants|jeans|trousers|leggings|joggers|shorts|slacks|chinos/, Pants],
  [/shirt|\btees?\b|\btops?\b|blouse|polo/, Shirt],
  // Papers and money
  [/passport|\bvisa\b/, Passport],
  [/tickets?\b|boarding pass|\bpass\b/, Ticket],
  [/cash|money|currency/, Banknote],
  [/\bcards?\b|license|licence|\bid\b/, CreditCard],
  [/\bkeys?\b/, KeyRound],
  // Gear, food and the rest
  [/umbrella/, Umbrella],
  [/bottle|tumbler|thermos/, GlassWater],
  [/snacks?\b|granola|protein bar/, Cookie],
  [/coffee|\btea\b/, Coffee],
  [/wine|champagne/, Wine],
  [/book|kindle|magazine|journal/, BookOpen],
  [/\bskis?\b|skiing|snowboard|goggles|helmet/, MountainSnow],
  [/\bgym\b|yoga|workout|weights/, Dumbbell],
  [/tent|sleeping bag|camping/, Tent],
  [/flashlight|headlamp|torch/, Flashlight],
  [/gift|\bpresent\b|souvenir/, Gift],
  [/speaker|music/, Music],
  [/beach|\bpool\b|float/, Waves],
  [/cocktail|drinks/, Martini],
  [/\bbath\b|\bspa\b|hot tub|sauna/, Bath],
  [/pocket/, Pocket],
];

/** Things to wear that a name ends on: a "cable knit sweater" is a sweater. */
const WORN: LucideIcon[] = [
  Sock,
  Boot,
  Heel,
  Sneaker,
  FlatShoe,
  Sunglasses,
  Glasses,
  Beanie,
  Hat,
  Scarf,
  Mitten,
  Belt,
  Dress,
  Skirt,
  Coat,
  Sweater,
  Pants,
  Shirt,
];
const ENDS_ON = BY_NAME.filter(([, icon]) => WORN.includes(icon)).map(
  ([words, icon]) => [new RegExp(`(?:${words.source})\\w*$`), icon] as const,
);
/** Unless an earlier word says more: a "bikini top" is for swimming. */
const SAYS_MORE: LucideIcon[] = [
  Swimsuit,
  Moon,
  TankTop,
  Tights,
  Shapewear,
  Bra,
  Underwear,
  ShowerHead,
];

/**
 * The icon for something a person typed: a piece of clothing, a thing to
 * pack, a pet's supplies. `fallback` is what to show when nothing matches,
 * usually the icon of the category or slot the thing is filed under.
 */
export function iconFor(
  name: string,
  fallback: LucideIcon = Package,
): LucideIcon {
  const text = name.toLowerCase();
  const first = BY_NAME.find(([words]) => words.test(text))?.[1];
  if (!first || SAYS_MORE.includes(first)) return first ?? fallback;
  // "Heels for the bistro" are heels.
  const itself = text.split(/ (?:for|with|in|of) |[,(]/)[0].trim();
  return ENDS_ON.find(([words]) => words.test(itself))?.[1] ?? first;
}
