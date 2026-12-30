import type { Case, Thing } from "./cases";
import { plan } from "./cases";

/**
 * A fourth set, written on 2026-12-30 before the version it is for was there.
 * It holds what was repaired or added after the third set: packing by voice
 * on the packing screen, what is bought on the trip, things the app has never
 * heard of, sisters of the mistakes found so far, and two whole weekends told
 * in one breath.
 */

const HOME = ["pack"] as const;
const BOUGHT = ["got"] as const;
const TO_GET = ["plan", "todo"] as const;

const thing = (
  name: RegExp,
  as: Thing["as"],
  keeps: string[] = [],
  fits: Thing["fits"] = [],
  more: Partial<Thing> = {},
): Thing => ({ name, as, keeps, fits, ...more });

/** Said on the packing screen, with two bags and six things on the list. */
const PACKING: Case[] = [
  {
    id: "four-socks",
    said: "Make the socks four pairs",
    wants: [{ do: "count", of: /socks/i, many: 4 }],
  },
  {
    id: "three-shirts",
    said: "Actually I want three white shirts not one",
    wants: [{ do: "count", of: /shirt/i, many: 3 }],
  },
  {
    id: "all-in-one",
    said: "Put everything in the green suitcase",
    wants: [
      {
        do: "place",
        into: /green/i,
        things: [
          /socks/i,
          /shirt/i,
          /boots/i,
          /headphones/i,
          /jacket/i,
          /toothbrush/i,
        ],
      },
    ],
  },
  {
    id: "goes-in-carry-on",
    said: "The headphones go in my carry-on",
    wants: [{ do: "place", into: /carry/i, things: [/headphones/i] }],
  },
  {
    id: "no-boots",
    said: "I don't need the hiking boots after all",
    wants: [{ do: "leave", things: [/boots/i] }],
  },
  {
    id: "forgot-charger",
    said: "Oh I almost forgot a phone charger",
    wants: [],
    things: [thing(/charger/i, HOME, ["phone"], ["electronics"])],
  },
  {
    id: "forgot-toothbrush",
    said: "I forgot my toothbrush at home",
    isThere: true as const,
    wants: [{ do: "leave", things: [/toothbrush/i] }],
  },
  {
    id: "two-are-in",
    said: "The rain jacket and the headphones are packed",
    wants: [{ do: "tick", things: [/jacket/i, /headphones/i] }],
  },
  {
    id: "new-in-carry-on",
    said: "Put my passport and a crossword book in the carry-on",
    wants: [],
    things: [
      thing(/passport/i, HOME, [], ["documents"], { bag: /carry/i }),
      thing(/book/i, HOME, ["crossword"], ["gear"], { bag: /carry/i }),
    ],
  },
  {
    id: "plain-list",
    said: "Shampoo, conditioner, a loofah, two razors",
    wants: [],
    things: [
      thing(/shampoo/i, HOME, [], ["toiletries", "beauty"]),
      thing(/conditioner/i, HOME, [], ["toiletries", "beauty"]),
      thing(/loofah/i, HOME, [], ["toiletries", "beauty"]),
      thing(/razors?/i, HOME, [], ["toiletries", "beauty"], { many: 2 }),
    ],
  },
  {
    id: "plan-and-blazer",
    said: "We have dinner at the Gilded Pear Saturday at 8 so I need a blazer and dress shoes",
    wants: [plan(/gilded pear/i, { day: "sat", at: "20:00", kind: "meal" })],
    things: [
      thing(/blazer/i, HOME, [], ["clothing"]),
      thing(/shoes/i, HOME, ["dress"], ["shoes"]),
    ],
  },
].map((one) => ({ ...one, isPacking: true }) as Case);

/** Said on the trip. */
const BOUGHT_THERE: Case[] = [
  {
    id: "taffy-and-spoon",
    said: "Picked up some saltwater taffy and a wooden spoon at the gift shop",
    wants: [],
    things: [
      thing(/taffy/i, BOUGHT, ["saltwater"]),
      thing(/spoon/i, BOUGHT, ["wooden"], ["gear"]),
    ],
  },
  {
    id: "bracelet",
    said: "I got myself a silver bracelet",
    wants: [],
    things: [thing(/bracelet/i, BOUGHT, ["silver"], ["accessories"])],
  },
  {
    id: "cider-for-dad",
    said: "Just bought two bottles of cider for my dad",
    wants: [],
    things: [thing(/cider/i, BOUGHT, ["dad"], [], { many: 2 })],
  },
  {
    id: "tin-robot",
    said: "Found a little tin robot for my nephew",
    wants: [],
    things: [thing(/robot/i, BOUGHT, ["tin", "nephew"], ["gear"])],
  },
  {
    id: "puppet-tickets",
    said: "Bought tickets for the puppet show tonight at 6",
    wants: [plan(/puppet/i, { day: "sat", at: "18:00", isBooked: true })],
  },
].map((one) => ({ ...one, hasPlans: true, isThere: true }) as Case);

const NEVER_HEARD_OF: Case[] = [
  {
    id: "theremin",
    said: "Pack my theremin a yoga wheel and the label maker",
    wants: [],
    things: [
      thing(/theremin/i, HOME, [], ["gear", "electronics"]),
      thing(/wheel/i, HOME, ["yoga"], ["gear"]),
      thing(/label maker/i, HOME, [], ["gear", "electronics"]),
    ],
  },
  {
    id: "zephlo",
    said: "Bring the Zephlo and two Marnie pods",
    wants: [],
    things: [
      thing(/zephlo/i, HOME),
      thing(/pods?/i, HOME, ["Marnie"], [], { many: 2 }),
    ],
  },
  {
    id: "cooling-towel",
    said: "I need compression socks and a cooling towel",
    wants: [],
    things: [
      thing(/socks/i, HOME, ["compression"], ["clothing", "health"]),
      thing(/towel/i, HOME, ["cooling"], ["toiletries", "gear", "health"]),
    ],
  },
  {
    id: "bug-zapper",
    said: "Don't let me forget the bug zapper and a mosquito net",
    wants: [],
    things: [
      thing(/zapper/i, HOME, ["bug"], ["electronics", "gear", "health"]),
      thing(/\bnet\b/i, HOME, ["mosquito"], ["gear", "health"]),
    ],
  },
  {
    id: "also-mask",
    said: "Also a sleeping mask",
    wants: [],
    things: [
      thing(
        /mask/i,
        HOME,
        ["sleeping"],
        ["accessories", "health", "toiletries", "gear", "beauty"],
        { mayAsk: true },
      ),
    ],
  },
].map((one) => ({ ...one, hasPlans: true }) as Case);

const SISTERS: Case[] = [
  {
    id: "bookstore-found",
    said: "Found a cute little bookstore for Sunday",
    wants: [plan(/bookstore/i, { day: "sun", kind: "activity" })],
  },
  {
    id: "spa-starts",
    said: "The spa starts at 2 now",
    wants: [{ do: "change", of: /spa/i, at: "14:00" }],
  },
  {
    id: "could-skating",
    said: "Could skating start at 6 instead",
    wants: [{ do: "change", of: /skating/i, at: "18:00" }],
  },
  { id: "wait-a-minute", said: "Wait a minute let me check", wants: [] },
  { id: "broken-off-5", said: "And on Monday we could", wants: [] },
  {
    id: "cards-and-flowers",
    said: "Get a card for my aunt and flowers for my grandma",
    wants: [],
    things: [
      thing(/\bcard\b/i, TO_GET, ["aunt"]),
      thing(/flowers/i, TO_GET, ["grandma"]),
    ],
  },
  {
    id: "poster-shop",
    said: "I want to go to the poster shop on Sunday at 3 and get one for my office",
    wants: [plan(/poster shop/i, { day: "sun", at: "15:00" })],
    mayAdd: /poster|office/i,
    keeps: ["office"],
  },
  {
    id: "up-breakfast-fishing",
    said: "Sunday up at 6 breakfast at 7 and fishing at 8",
    wants: [
      plan(/breakfast/i, { day: "sun", at: "07:00", kind: "meal" }),
      plan(/fishing/i, { day: "sun", at: "08:00", kind: "activity" }),
    ],
  },
].map((one) => ({ ...one, hasPlans: true }) as Case);

/** A whole weekend in one breath. The app gives the AI eight seconds. */
const LONG: Case[] = [
  {
    id: "long-with-hours",
    said: "Okay so Friday check into the Fern Hollow Inn at 3 then walk by the river at 4 dinner at the Blue Kettle at 7 and a movie at 9 Saturday breakfast at 8 archery at 10 lunch at the farm stand at 12:30 pottery class at 2 nap at 4 then dinner with the Parkers at 6:30 and stargazing at 9:30 Sunday coffee at 8:30 the covered market at 10 kayaking at 1 tea at the castle at 3:30 pizza at 6 and board games at 8 Monday breakfast at 9 check out at 11 and drive home at 11:30",
    wants: [
      plan(/fern hollow/i, { day: "fri", at: "15:00", kind: "stay" }),
      plan(/river/i, { day: "fri", at: "16:00" }),
      plan(/blue kettle/i, { day: "fri", at: "19:00", kind: "meal" }),
      plan(/movie/i, { day: "fri", at: "21:00" }),
      plan(/breakfast/i, { day: "sat", at: "08:00", kind: "meal" }),
      plan(/archery/i, { day: "sat", at: "10:00" }),
      plan(/lunch|farm stand/i, { day: "sat", at: "12:30", kind: "meal" }),
      plan(/pottery/i, { day: "sat", at: "14:00" }),
      plan(/nap/i, { day: "sat", at: "16:00" }),
      plan(/dinner/i, { day: "sat", at: "18:30", keeps: ["Parkers"] }),
      plan(/stargazing/i, { day: "sat", at: "21:30" }),
      plan(/coffee/i, { day: "sun", at: "08:30" }),
      plan(/market/i, { day: "sun", at: "10:00" }),
      plan(/kayak/i, { day: "sun", at: "13:00" }),
      plan(/\btea\b/i, { day: "sun", at: "15:30", keeps: ["castle"] }),
      plan(/pizza/i, { day: "sun", at: "18:00", kind: "meal" }),
      plan(/board games/i, { day: "sun", at: "20:00" }),
      plan(/breakfast/i, { day: "mon", at: "09:00", kind: "meal" }),
      plan(/home/i, { day: "mon", at: "11:30", kind: "travel" }),
    ],
    mayAdd: /check ?-?out/i,
  },
  {
    id: "long-thinking-aloud",
    said: "Um Saturday let's do like a slow morning with waffles at 9:30 then the toy museum at 11 and lunch at the food hall around 1 then rent paddle boats at 2:30 and get gelato and have dinner at Rosalind's at 7 and after that the light show at 9 and then Sunday swim at 8 brunch at 10 visit the monastery at noon have a picnic at 1:30 go up the cable car at 3 look for presents at the craft fair at 4:30 burgers at 6:30 and karaoke at 9 and Monday eat at the airport at 11 and fly home at 1:20 PM",
    wants: [
      plan(/waffles/i, { day: "sat", at: "09:30", kind: "meal" }),
      plan(/toy museum/i, { day: "sat", at: "11:00" }),
      plan(/lunch|food hall/i, { day: "sat", at: "13:00", kind: "meal" }),
      plan(/paddle boat/i, { day: "sat", at: "14:30" }),
      plan(/gelato/i, { day: "sat" }),
      plan(/rosalind/i, { day: "sat", at: "19:00", kind: "meal" }),
      plan(/light show/i, { day: "sat", at: "21:00" }),
      plan(/swim/i, { day: "sun", at: "08:00" }),
      plan(/brunch/i, { day: "sun", at: "10:00", kind: "meal" }),
      plan(/monastery/i, { day: "sun", at: "12:00" }),
      plan(/picnic/i, { day: "sun", at: "13:30" }),
      plan(/cable car/i, { day: "sun", at: "15:00" }),
      plan(/craft fair|presents/i, { day: "sun", at: "16:30" }),
      plan(/burgers/i, { day: "sun", at: "18:30", kind: "meal" }),
      plan(/karaoke/i, { day: "sun", at: "21:00" }),
      plan(/airport/i, { day: "mon", at: "11:00" }),
      plan(/home|flight|fly/i, { day: "mon", at: "13:20", kind: "travel" }),
    ],
  },
];

export const FOURTH = {
  "On the packing screen": PACKING,
  "Bought on the trip": BOUGHT_THERE,
  "Things it has never heard of": NEVER_HEARD_OF,
  "Sisters of repaired mistakes": SISTERS,
  "A whole weekend in one breath": LONG,
};
