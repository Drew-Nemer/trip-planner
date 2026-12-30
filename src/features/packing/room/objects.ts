import type { StaticImageData } from "next/image";
import { slotByName } from "@/features/outfits/garments";
import type { PackingCategory } from "@/lib/database.types";
import adapter from "./pictures/thing-adapter.webp";
import backpack from "./pictures/thing-backpack.webp";
import bandaids from "./pictures/thing-bandaids.webp";
import blanket from "./pictures/thing-blanket.webp";
import boardgame from "./pictures/thing-boardgame.webp";
import book from "./pictures/thing-book.webp";
import bracelet from "./pictures/thing-bracelet.webp";
import brush from "./pictures/thing-brush.webp";
import bugspray from "./pictures/thing-bugspray.webp";
import cable from "./pictures/thing-cable.webp";
import camera from "./pictures/thing-camera.webp";
import cards from "./pictures/thing-cards.webp";
import cash from "./pictures/thing-cash.webp";
import chargeblock from "./pictures/thing-chargeblock.webp";
import charger from "./pictures/thing-charger.webp";
import clawclip from "./pictures/thing-clawclip.webp";
import comb from "./pictures/thing-comb.webp";
import contacts from "./pictures/thing-contacts.webp";
import cotton from "./pictures/thing-cotton.webp";
import cream from "./pictures/thing-cream.webp";
import creditcard from "./pictures/thing-creditcard.webp";
import curler from "./pictures/thing-curler.webp";
import deodorant from "./pictures/thing-deodorant.webp";
import dryer from "./pictures/thing-dryer.webp";
import earbuds from "./pictures/thing-earbuds.webp";
import earplugs from "./pictures/thing-earplugs.webp";
import earrings from "./pictures/thing-earrings.webp";
import eyedrops from "./pictures/thing-eyedrops.webp";
import firstaid from "./pictures/thing-firstaid.webp";
import floss from "./pictures/thing-floss.webp";
import gift from "./pictures/thing-gift.webp";
import glasses from "./pictures/thing-glasses.webp";
import glassescase from "./pictures/thing-glassescase.webp";
import goggles from "./pictures/thing-goggles.webp";
import hairbrush from "./pictures/thing-hairbrush.webp";
import hairspray from "./pictures/thing-hairspray.webp";
import hairties from "./pictures/thing-hairties.webp";
import handwarmers from "./pictures/thing-handwarmers.webp";
import headlamp from "./pictures/thing-headlamp.webp";
import headphones from "./pictures/thing-headphones.webp";
import helmet from "./pictures/thing-helmet.webp";
import idcard from "./pictures/thing-idcard.webp";
import inhaler from "./pictures/thing-inhaler.webp";
import key from "./pictures/thing-key.webp";
import laptop from "./pictures/thing-laptop.webp";
import laundrybag from "./pictures/thing-laundrybag.webp";
import lens from "./pictures/thing-lens.webp";
import liftpass from "./pictures/thing-liftpass.webp";
import light from "./pictures/thing-light.webp";
import lintroller from "./pictures/thing-lintroller.webp";
import lipbalm from "./pictures/thing-lipbalm.webp";
import lipstick from "./pictures/thing-lipstick.webp";
import lotion from "./pictures/thing-lotion.webp";
import makeup from "./pictures/thing-makeup.webp";
import mascara from "./pictures/thing-mascara.webp";
import memorycard from "./pictures/thing-memorycard.webp";
import mouthwash from "./pictures/thing-mouthwash.webp";
import mug from "./pictures/thing-mug.webp";
import nailclippers from "./pictures/thing-nailclippers.webp";
import nailpolish from "./pictures/thing-nailpolish.webp";
import notebook from "./pictures/thing-notebook.webp";
import papers from "./pictures/thing-papers.webp";
import passport from "./pictures/thing-passport.webp";
import pearls from "./pictures/thing-pearls.webp";
import perfume from "./pictures/thing-perfume.webp";
import period from "./pictures/thing-period.webp";
import phone from "./pictures/thing-phone.webp";
import pills from "./pictures/thing-pills.webp";
import pillweek from "./pictures/thing-pillweek.webp";
import powerbank from "./pictures/thing-powerbank.webp";
import razor from "./pictures/thing-razor.webp";
import ring from "./pictures/thing-ring.webp";
import sanitizer from "./pictures/thing-sanitizer.webp";
import selfiestick from "./pictures/thing-selfiestick.webp";
import shampoo from "./pictures/thing-shampoo.webp";
import shavingcream from "./pictures/thing-shavingcream.webp";
import sleepmask from "./pictures/thing-sleepmask.webp";
import snacks from "./pictures/thing-snacks.webp";
import steamer from "./pictures/thing-steamer.webp";
import straightener from "./pictures/thing-straightener.webp";
import studs from "./pictures/thing-studs.webp";
import sunscreen from "./pictures/thing-sunscreen.webp";
import tablet from "./pictures/thing-tablet.webp";
import toothpaste from "./pictures/thing-toothpaste.webp";
import towel from "./pictures/thing-towel.webp";
import travelpillow from "./pictures/thing-travelpillow.webp";
import tripod from "./pictures/thing-tripod.webp";
import tweezers from "./pictures/thing-tweezers.webp";
import umbrella from "./pictures/thing-umbrella.webp";
import wallet from "./pictures/thing-wallet.webp";
import watch from "./pictures/thing-watch.webp";
import waterBottle from "./pictures/thing-water-bottle.webp";
import wipes from "./pictures/thing-wipes.webp";

/** A small thing's drawing, and how big it lies in an open bag on a phone. */
export type ObjectDrawing = { image: StaticImageData; w: number; h: number };

/** The drawings, all in one light. */
const DRAWN = {
  adapter: { image: adapter, w: 56, h: 49 },
  backpack: { image: backpack, w: 87, h: 88 },
  bandaids: { image: bandaids, w: 48, h: 37 },
  blanket: { image: blanket, w: 86, h: 72 },
  boardgame: { image: boardgame, w: 72, h: 56 },
  book: { image: book, w: 58, h: 54 },
  bracelet: { image: bracelet, w: 50, h: 44 },
  brush: { image: brush, w: 52, h: 48 },
  bugspray: { image: bugspray, w: 43, h: 54 },
  cable: { image: cable, w: 56, h: 46 },
  camera: { image: camera, w: 64, h: 47 },
  cards: { image: cards, w: 56, h: 36 },
  cash: { image: cash, w: 58, h: 34 },
  chargeblock: { image: chargeblock, w: 48, h: 47 },
  charger: { image: charger, w: 62, h: 53 },
  clawclip: { image: clawclip, w: 50, h: 37 },
  comb: { image: comb, w: 56, h: 33 },
  contacts: { image: contacts, w: 56, h: 31 },
  cotton: { image: cotton, w: 48, h: 46 },
  cream: { image: cream, w: 50, h: 49 },
  creditcard: { image: creditcard, w: 54, h: 39 },
  curler: { image: curler, w: 72, h: 52 },
  deodorant: { image: deodorant, w: 48, h: 48 },
  dryer: { image: dryer, w: 62, h: 50 },
  earbuds: { image: earbuds, w: 48, h: 44 },
  earplugs: { image: earplugs, w: 42, h: 26 },
  earrings: { image: earrings, w: 52, h: 34 },
  eyedrops: { image: eyedrops, w: 38, h: 46 },
  firstaid: { image: firstaid, w: 66, h: 47 },
  floss: { image: floss, w: 48, h: 36 },
  gift: { image: gift, w: 66, h: 64 },
  glasses: { image: glasses, w: 62, h: 44 },
  glassescase: { image: glassescase, w: 62, h: 39 },
  goggles: { image: goggles, w: 84, h: 55 },
  hairbrush: { image: hairbrush, w: 52, h: 58 },
  hairspray: { image: hairspray, w: 43, h: 54 },
  hairties: { image: hairties, w: 48, h: 32 },
  handwarmers: { image: handwarmers, w: 56, h: 41 },
  headlamp: { image: headlamp, w: 56, h: 53 },
  headphones: { image: headphones, w: 66, h: 40 },
  helmet: { image: helmet, w: 90, h: 89 },
  idcard: { image: idcard, w: 54, h: 34 },
  inhaler: { image: inhaler, w: 38, h: 48 },
  key: { image: key, w: 50, h: 42 },
  laptop: { image: laptop, w: 84, h: 76 },
  laundrybag: { image: laundrybag, w: 78, h: 72 },
  lens: { image: lens, w: 48, h: 50 },
  liftpass: { image: liftpass, w: 54, h: 49 },
  light: { image: light, w: 54, h: 48 },
  lintroller: { image: lintroller, w: 60, h: 41 },
  lipbalm: { image: lipbalm, w: 48, h: 44 },
  lipstick: { image: lipstick, w: 50, h: 46 },
  lotion: { image: lotion, w: 48, h: 51 },
  makeup: { image: makeup, w: 50, h: 58 },
  mascara: { image: mascara, w: 54, h: 39 },
  memorycard: { image: memorycard, w: 44, h: 37 },
  mouthwash: { image: mouthwash, w: 43, h: 50 },
  mug: { image: mug, w: 58, h: 48 },
  nailclippers: { image: nailclippers, w: 54, h: 46 },
  nailpolish: { image: nailpolish, w: 40, h: 46 },
  notebook: { image: notebook, w: 56, h: 52 },
  papers: { image: papers, w: 58, h: 53 },
  passport: { image: passport, w: 54, h: 52 },
  pearls: { image: pearls, w: 54, h: 38 },
  perfume: { image: perfume, w: 46, h: 50 },
  period: { image: period, w: 60, h: 51 },
  phone: { image: phone, w: 53, h: 54 },
  pills: { image: pills, w: 46, h: 51 },
  pillweek: { image: pillweek, w: 66, h: 29 },
  powerbank: { image: powerbank, w: 47, h: 56 },
  razor: { image: razor, w: 46, h: 51 },
  ring: { image: ring, w: 34, h: 31 },
  sanitizer: { image: sanitizer, w: 43, h: 48 },
  selfiestick: { image: selfiestick, w: 68, h: 58 },
  shampoo: { image: shampoo, w: 62, h: 50 },
  shavingcream: { image: shavingcream, w: 43, h: 54 },
  sleepmask: { image: sleepmask, w: 66, h: 41 },
  snacks: { image: snacks, w: 52, h: 52 },
  steamer: { image: steamer, w: 66, h: 45 },
  straightener: { image: straightener, w: 74, h: 46 },
  studs: { image: studs, w: 44, h: 22 },
  sunscreen: { image: sunscreen, w: 48, h: 47 },
  tablet: { image: tablet, w: 66, h: 60 },
  toothpaste: { image: toothpaste, w: 62, h: 33 },
  towel: { image: towel, w: 72, h: 58 },
  travelpillow: { image: travelpillow, w: 86, h: 72 },
  tripod: { image: tripod, w: 70, h: 60 },
  tweezers: { image: tweezers, w: 52, h: 29 },
  umbrella: { image: umbrella, w: 84, h: 54 },
  wallet: { image: wallet, w: 60, h: 43 },
  watch: { image: watch, w: 46, h: 53 },
  waterBottle: { image: waterBottle, w: 50, h: 57 },
  wipes: { image: wipes, w: 58, h: 44 },
} satisfies Record<string, ObjectDrawing>;

/**
 * Which drawing a name asks for. The first that fits is used, so "watch
 * charger" is a charger and "sun lotion" is not the bottle from the bathroom.
 */
const WORDS: [RegExp, keyof typeof DRAWN][] = [
  [/(glasses|spectacle) ?case/, "glassescase"],
  [
    /(?<!\b(sun|wine|champagne|opera) )\b(eye)?glasses\b|\breaders\b/,
    "glasses",
  ],
  [/power ?bank|portable charger|battery pack/, "powerbank"],
  [/selfie ?-?sticks?\b/, "selfiestick"],
  [/\btripods?\b|\bphone (stand|holder|mount)/, "tripod"],
  [
    /\b(ring|selfie|phone|photo|video|led|small|clip ?-?on) ?lights?\b/,
    "light",
  ],
  [/\b(camera|zoom|wide ?-?angle|phone) lens(es)?\b/, "lens"],
  [/\b(memory|(micro ?)?sd) ?-?cards?\b/, "memorycard"],
  [
    /\b(charging|charger|power) ?-?(blocks?|bricks?|cubes?|plugs?)\b|\bwall chargers?\b/,
    "chargeblock",
  ],
  [/\b(?<!jumper )cables?\b|\b(?<!extension )cords?\b/, "cable"],
  [
    /\bcontacts?\b (lens|lenses|case|solution)|\bcontacts\b|lens (case|solution)|\bsaline\b/,
    "contacts",
  ],
  [/\bpill ?(organi[sz]er|box|case|minder)/, "pillweek"],
  [/\binhalers?\b/, "inhaler"],
  [/\beye ?drops?\b/, "eyedrops"],
  [/first ?-?aid/, "firstaid"],
  [/band ?-?aids?|\bbandages?\b|\bblister|moleskin|\bplasters?\b/, "bandaids"],
  [/sanitizer|sanitiser|hand gel/, "sanitizer"],
  [
    /\b(bug|insect|mosquito|tick)\b ?-?(spray|repellent|wipes)|\brepellent\b/,
    "bugspray",
  ],
  [/\beye ?lash curler/, "mascara"],
  [/straighten|flat ?iron|hot comb/, "straightener"],
  [/curling|\bcurlers?\b|\bwand\b|hot rollers?/, "curler"],
  [/\bcombs?\b/, "comb"],
  [/claw|hair ?clips?|\bbarrettes?\b|bobby ?pins?|hair ?pins?/, "clawclip"],
  [/hair ?-?(ties?|elastics?|bands?)|scrunch/, "hairties"],
  [
    /hair ?spray|dry shampoo|(texturi[sz]ing|setting) spray|\bmousse\b/,
    "hairspray",
  ],
  [/shav(e|ing) ?(cream|foam|gel)/, "shavingcream"],
  [/perfume|cologne|fragrance|body (mist|spray)/, "perfume"],
  [/nail (polish|varnish)|polish remover/, "nailpolish"],
  [/nail (clippers?|file|scissors|kit)|emery/, "nailclippers"],
  [/mascara|eye ?liner|\b(eye ?)?lash(es)?\b/, "mascara"],
  [/tweezers?/, "tweezers"],
  [/shampoo|conditioner|(body|face) ?wash|shower gel/, "shampoo"],
  [/\bfloss/, "floss"],
  [/mouth ?wash/, "mouthwash"],
  [
    /(night|face|eye|day|hand) ?cream|moisturi[sz]er|\bserum\b|\btoner\b|face mask|sheet mask|\bbalm\b(?<!lip balm)/,
    "cream",
  ],
  [/cotton|q-? ?tips?|swabs?/, "cotton"],
  [/\blip ?(balm|mask)|chap ?stick/, "lipbalm"],
  [/\bwipes?\b(?<!lens wipe)|\btissues?\b/, "wipes"],
  [
    /tampons?|menstrual|\bperiod\b(?! ?(underwear|panties|pants))|\bpanty ?liners?|sanitary|\b(maxi )?pads\b(?<!blister pads)/,
    "period",
  ],
  [/\badapt(e|o)rs?\b|\bconverter\b|power strip/, "adapter"],
  [
    /\b(i|cell ?|mobile )?phones?\b(?! ?(charg|case|cable|cord|stand|holder))/,
    "phone",
  ],
  [
    /(\bi ?pad|\btablet|kindle|e-? ?reader)\b(?! ?(charg|cable|cord))/,
    "tablet",
  ],
  [/ear ?(buds?|pods?)|air ?pods?/, "earbuds"],
  [/(sleep|eye)(ing)? ?mask/, "sleepmask"],
  [/ear ?plugs?/, "earplugs"],
  [/(travel|neck) ?pillow|\bpillow\b(?! ?case)/, "travelpillow"],
  [/\bday ?-?pack|\bhiking pack|\bruck ?sack/, "backpack"],
  [/laundry|dirty clothes bag/, "laundrybag"],
  [/steamer|travel iron/, "steamer"],
  [/\blint\b/, "lintroller"],
  [/(hand|toe|foot) ?-?warmers?|heat ?packs?/, "handwarmers"],
  [/(?<!swim(ming)? )\bgoggles?\b/, "goggles"],
  [/helmet/, "helmet"],
  [/lift (pass|ticket)|ski pass|season pass/, "liftpass"],
  [
    /\bid\b( card)?|licen[cs]e|(insurance|student|vaccin\w*|membership) card/,
    "idcard",
  ],
  [/(credit|debit|bank|gift) ?cards?/, "creditcard"],
  [/\bcash\b|\bmoney\b|\bcoins?\b|currency/, "cash"],
  [/(playing|deck of|game of) ?cards?|card games?|\buno\b/, "cards"],
  [/board ?games?|\bgames?\b|\bpuzzle/, "boardgame"],
  [
    /tickets?|boarding pass|itinerary|reservations?|confirmations?|documents?|paperwork|\bvisa\b|insurance|\bforms?\b|printouts?/,
    "papers",
  ],
  [/\bgifts?\b|\bpresents?\b|souvenirs?/, "gift"],
  [/head ?lamp|flash ?light|torch/, "headlamp"],
  [/blanket|\bthrow\b/, "blanket"],
  [/\b(journal|notebook|diary|planner|sketchbook)s?\b/, "notebook"],
  [/umbrella/, "umbrella"],
  [
    /charg(er|ing)|\b(cable|cord|power bank|(plug|power|travel) adapter)s?\b/,
    "charger",
  ],
  [/tooth ?paste/, "toothpaste"],
  [/tooth ?brush/, "brush"],
  [/camera|gopro/, "camera"],
  [/(hair|blow) ?-?dryer/, "dryer"],
  [/\bkeys?\b/, "key"],
  [
    /medic|\bmeds\b|\bpills?\b|vitamin|supplement|prescription(?! (sun)?glasses)|ibuprofen|advil|tylenol|allerg|melatonin|birth control|antacid/,
    "pills",
  ],
  [/sun ?(screen|block|cream|lotion)|\bspf\b/, "sunscreen"],
  [/hair ?-?brush|\bcombs?\b/, "hairbrush"],
  [/deodorant|antiperspirant/, "deodorant"],
  [/lipstick|\blip (balm|gloss|liner|stain)|chapstick/, "lipstick"],
  [
    /make ?-?up|mascara|foundation|concealer|eye ?(shadow|liner)|blush\b|bronzer|highlighter/,
    "makeup",
  ],
  [/\brazors?\b|\bshavers?\b/, "razor"],
  [
    /lotion|moisturi[sz]er|shampoo|conditioner|(body|face) ?wash|shower gel|cleanser|hand (cream|soap)|\bsoap\b/,
    "lotion",
  ],
  [/\btowels?\b/, "towel"],
  [/\bpassports?\b/, "passport"],
  [/\bwallet\b/, "wallet"],
  [/head ?phones?|ear ?(phones?|buds?|pods?)|air ?pods?/, "headphones"],
  [/laptop|macbook|\bcomputer\b/, "laptop"],
  [/\bwatch(es)?\b/, "watch"],
  [/\bpearls\b/, "pearls"],
  [/\bstuds?\b|pearl earrings?/, "studs"],
  [/\bearrings?\b/, "earrings"],
  [/\bbracelets?\b|\bbangles?\b/, "bracelet"],
  [/\brings?\b(?! light)/, "ring"],
  [/water ?bottle|thermos|tumbler|\bflask\b|^(bottled )?water$/, "waterBottle"],
  [/\bmugs?\b|\b(tea|coffee) ?cups?\b/, "mug"],
  [
    /\bsnacks?\b|granola|trail mix|\bchips\b|\bcand(y|ies)\b|\bchocolates?\b|\bcookies?\b|\bsweets\b/,
    "snacks",
  ],
  [/\b(books?|novel|journal|notebook)\b/, "book"],
  [
    /pain ?(reliever|killers?)|aspirin|acetaminophen|aleve|excedrin|histamine|benadryl|claritin|zyrtec|allegra|\btums\b|pepto|imodium|dramamine|motion sickness|nausea|sleep aid|cough|(day|ny)quil|antibiotic|laxative|probiotic|electrolyte|fish oil|magnesium|collagen/,
    "pills",
  ],
  [
    /hair (oil|gel|mask)|heat protectant|leave-? ?in|edge control|body scrub|after ?sun|\baloe\b|(face|body) oil|micellar|retinol|skin ?care|vaseline|aquaphor|after ?shave|neosporin|hydrocortisone|antiseptic/,
    "lotion",
  ],
  [
    /(round|hot|paddle|detangling|wig) brush|hair pick|^brush$|\bwigs?\b|bonnet|hair wrap/,
    "hairbrush",
  ],
  [/^dryer$|diffuser|airwrap/, "dryer"],
  [
    /contour|\bprimer\b|\b(setting )?powder\b(?<!protein powder)|\bbrows?\b|\b(bb|cc) cream|beauty blender|compact( mirror)?|lip tint/,
    "makeup",
  ],
  [/trimmer|epilator/, "razor"],
  [/\bplug\b|\busb\b|\bbatter(y|ies)\b/, "charger"],
  [/wash ?cloth/, "towel"],
  [/zip ?-?(lock|top)|zip ?bag|\bliquids\b|travel (bottles?|size)/, "shampoo"],
  [/(wet|dry) ?bag|bag for wet/, "laundrybag"],
  [/sleeping ?bag/, "blanket"],
  [/(fashion|body|boob) tape/, "bandaids"],
];

/** For a name that says nothing more: something of its kind. */
const OF_ITS_KIND: Partial<Record<PackingCategory, keyof typeof DRAWN>> = {
  health: "firstaid",
  beauty: "makeup",
  toiletries: "shampoo",
  electronics: "charger",
  documents: "papers",
  gear: "headlamp",
};

/** Worn too, though most of what is called an accessory is a small thing. */
const WORN_ACCESSORY =
  /\b(belts?|scar(f|ves)|hats?|beanies?|caps?|berets?|gloves?|mittens?|((neck|bow) ?)?ties?|head ?bands?|gaiters?|bandanas?|ear ?muffs?)\b/;
/** A "laptop bag" is a bag, and a "makeup bag" is full of makeup. */
const HAS_ITS_BAG = new Set<keyof typeof DRAWN>([
  "book",
  "camera",
  "laptop",
  "phone",
  "tablet",
]);
/** Said of clothes and of small things alike: a "gift wrap", a "brush set". */
const SAYS_NOTHING = /\b(sets?|wraps?|pump)\b/g;
/** Where a name goes on to say what a thing is for, or what it is like. */
const GOES_ON = /\b(for|with|in|of)\b|[,(]/;

/** Whether words name something to wear, or a bag to carry `held` in. */
function isWorn(words: string, held?: keyof typeof DRAWN): boolean {
  const slot = slotByName(words.replace(SAYS_NOTHING, ""));
  if (slot === "accessory") return WORN_ACCESSORY.test(words);
  if (slot === "bag") {
    return (
      held !== undefined && (HAS_ITS_BAG.has(held) || !/\bbags?\b/.test(words))
    );
  }
  return slot !== null && slot !== "beauty" && slot !== "extra";
}

/**
 * The drawing a thing's own name asks for. The last word says what it is: a
 * "cable knit sweater" is no cable, and "jumper cables" are no jumper.
 */
export function objectNamed(name: string): ObjectDrawing | undefined {
  const lower = name.toLowerCase();
  const [itself] = lower.split(GOES_ON);
  const find = (text: string) => {
    for (const [words, key] of WORDS) {
      const found = words.exec(text);
      if (found)
        return { key, after: text.slice(found.index + found[0].length) };
    }
  };
  const named = find(itself);
  // "Boots in chocolate" are boots.
  if (!named && isWorn(itself)) return undefined;
  const found = named ?? find(lower);
  if (!found || isWorn(found.after.split(GOES_ON)[0], found.key))
    return undefined;
  return DRAWN[found.key];
}

/** The drawing that stands for a whole category, if it has one. */
export function objectOf(category: PackingCategory): ObjectDrawing | undefined {
  const key = OF_ITS_KIND[category];
  return key && DRAWN[key];
}
