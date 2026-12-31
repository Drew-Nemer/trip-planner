import type { Case, Thing } from "./cases";
import { plan } from "./cases";

/**
 * Things nobody planned for: what is bought on the trip, gifts, odd things to
 * pack, names of brands that do not exist, and hair, skin and makeup. Drew
 * asked for them on 2026-12-30: what the app does not know must be kept as it
 * was said, and never be guessed into something else.
 *
 * "Everything else" is always a fitting place for a thing. `fits` names the
 * other places that a person would also find right.
 */

const BOUGHT = ["got"] as const;
const TO_BUY = ["plan", "todo"] as const;
const TO_PACK = ["pack"] as const;

const thing = (
  name: RegExp,
  as: Thing["as"],
  keeps: string[],
  fits: Thing["fits"] = [],
  more: Partial<Thing> = {},
): Thing => ({ name, as, keeps, fits, ...more });

const ON_THE_TRIP: Case[] = [
  {
    id: "plum-brandy",
    said: "I bought a bottle of plum brandy at the distillery",
    wants: [],
    things: [thing(/brandy/i, BOUGHT, ["plum brandy"])],
  },
  {
    id: "mug-and-jam",
    said: "Got a hand painted mug for my friend Nora and a jar of fig jam",
    wants: [],
    things: [
      thing(/mug/i, BOUGHT, ["hand painted", "Nora"], ["gear"]),
      thing(/jam/i, BOUGHT, ["fig jam"]),
    ],
  },
  {
    id: "glass-fox",
    said: "Found the cutest little glass fox for my sister",
    wants: [],
    things: [thing(/fox/i, BOUGHT, ["glass fox", "sister"])],
  },
  {
    id: "snow-globe",
    said: "This snow globe is a gift for my neighbor",
    wants: [],
    things: [
      thing(/globe/i, ["got", "pack"], ["snow globe", "neighbor"], ["gear"]),
    ],
  },
  {
    id: "from-the-market",
    said: "Bought earrings a wool scarf and three postcards at the market",
    wants: [],
    things: [
      thing(/earrings/i, BOUGHT, [], ["accessories"]),
      thing(/scarf/i, BOUGHT, ["wool"], ["accessories", "clothing"]),
      thing(/postcards?/i, BOUGHT, [], ["documents", "gear"], { many: 3 }),
    ],
  },
].map((one) => ({ ...one, hasPlans: true, isThere: true }));

const TO_GET: Case[] = [
  {
    id: "gin-on-saturday",
    said: "I want to buy a bottle of gin from a small distillery on Saturday",
    wants: [],
    things: [
      thing(/\bgin\b/i, TO_BUY, ["gin", "distillery"], [], { day: "sat" }),
    ],
  },
  {
    id: "for-my-brother",
    said: "Remind me to get a souvenir for my brother",
    wants: [],
    things: [thing(/souvenir/i, TO_BUY, ["souvenir", "brother"])],
  },
  {
    id: "sauce-and-magnet",
    said: "Buy a hot sauce for Theo and a magnet for the fridge",
    wants: [],
    things: [
      thing(/hot sauce/i, TO_BUY, ["Theo"]),
      thing(/magnet/i, TO_BUY, ["fridge"]),
    ],
  },
  {
    id: "bath-salts",
    said: "I already bought the bath salts",
    wants: [],
    things: [
      thing(
        /salts/i,
        TO_PACK,
        ["bath salts"],
        ["toiletries", "beauty", "health"],
      ),
    ],
  },
  {
    id: "candle-shop",
    said: "Saturday we go to the candle shop at 2 and I want to get one for my mom and also pack a tote bag for it",
    wants: [
      plan(/candle shop/i, { day: "sat", at: "14:00", kind: "activity" }),
    ],
    things: [thing(/tote/i, TO_PACK, [], ["accessories", "gear"])],
    mayAdd: /candle|mom/i,
    keeps: ["mom"],
  },
].map((one) => ({ ...one, hasPlans: true }) as Case);

const ODD: Case[] = [
  {
    id: "ukulele",
    said: "Pack my ukulele and the tarot cards",
    wants: [],
    things: [
      thing(/ukulele/i, TO_PACK, [], ["gear"]),
      thing(/cards/i, TO_PACK, ["tarot"], ["gear"]),
    ],
  },
  {
    id: "bottle-opener",
    said: "Bring the hand warmers a deck of cards and a bottle opener",
    wants: [],
    things: [
      thing(
        /warmers/i,
        TO_PACK,
        ["hand"],
        ["accessories", "gear", "clothing", "health"],
      ),
      thing(/cards/i, TO_PACK, [], ["gear"]),
      thing(/opener/i, TO_PACK, ["bottle"], ["gear"]),
    ],
  },
  {
    id: "heating-pad",
    said: "I need to pack a heating pad my retainer and the fuzzy blanket",
    wants: [],
    things: [
      thing(/heating pad/i, TO_PACK, [], ["health", "electronics"]),
      thing(/retainer/i, TO_PACK, [], ["health", "toiletries"]),
      thing(/blanket/i, TO_PACK, ["fuzzy"], ["gear", "accessories"]),
    ],
  },
  {
    id: "ring-and-key",
    said: "Don't forget my grandma's ring and the spare car key",
    wants: [],
    things: [
      thing(/\bring\b/i, ["pack", "todo"], ["grandma"], ["accessories"]),
      thing(
        /\bkey\b/i,
        ["pack", "todo"],
        ["spare", "car"],
        ["documents", "gear", "accessories"],
      ),
    ],
  },
  {
    id: "kazoo",
    said: "Also a kazoo",
    wants: [],
    things: [thing(/kazoo/i, TO_PACK, [], ["gear"], { mayAsk: true })],
  },
].map((one) => ({ ...one, hasPlans: true }) as Case);

const HAIR_AND_SKIN = ["beauty", "toiletries", "health"] as const;

const NAMES: Case[] = [
  {
    id: "unknown-brands",
    said: "Pack my Velloria serum and the Nuvo Halo",
    wants: [],
    things: [
      thing(/serum/i, TO_PACK, ["Velloria"], HAIR_AND_SKIN),
      thing(/halo/i, TO_PACK, ["Nuvo Halo"]),
    ],
  },
  {
    id: "brand-with-and",
    said: "Pack the Fern and Fable lip balm",
    wants: [],
    things: [thing(/lip balm/i, TO_PACK, ["Fern and Fable"], HAIR_AND_SKIN)],
  },
  {
    id: "for-my-curls",
    said: "Pack my heat protectant curl cream edge brush and silk bonnet",
    wants: [],
    things: [
      thing(/protectant/i, TO_PACK, ["heat"], HAIR_AND_SKIN),
      thing(/cream/i, TO_PACK, ["curl"], HAIR_AND_SKIN),
      thing(/brush/i, TO_PACK, ["edge"], HAIR_AND_SKIN),
      thing(
        /bonnet/i,
        TO_PACK,
        ["silk"],
        [...HAIR_AND_SKIN, "accessories", "clothing"],
      ),
    ],
  },
  {
    id: "lashes",
    said: "Bring foundation concealer setting spray lash glue and two pairs of lashes",
    wants: [],
    things: [
      thing(/foundation/i, TO_PACK, [], HAIR_AND_SKIN),
      thing(/concealer/i, TO_PACK, [], HAIR_AND_SKIN),
      thing(/spray/i, TO_PACK, ["setting"], HAIR_AND_SKIN),
      thing(/glue/i, TO_PACK, ["lash"], HAIR_AND_SKIN),
      thing(/lashes/i, TO_PACK, [], HAIR_AND_SKIN, { many: 2 }),
    ],
  },
  {
    id: "claw-clips",
    said: "Throw in the claw clips a wide tooth comb and dry shampoo",
    wants: [],
    things: [
      thing(/claw clips?/i, TO_PACK, [], [...HAIR_AND_SKIN, "accessories"]),
      thing(/comb/i, TO_PACK, ["wide tooth"], HAIR_AND_SKIN),
      thing(/shampoo/i, TO_PACK, ["dry"], HAIR_AND_SKIN),
    ],
  },
].map((one) => ({ ...one, hasPlans: true }) as Case);

export const SURPRISE = {
  "Bought on the trip": ON_THE_TRIP,
  "Still to buy": TO_GET,
  "Odd things to pack": ODD,
  "Brands, hair, skin and makeup": NAMES,
};
