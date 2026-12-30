import { brandSlot } from "../croquis/brands";
import { COLORS } from "../croquis/croquis";
import { type Slot, slotByName } from "../garments";

/** What the empty hanger on each part's rail says. */
export const NONE: Record<Slot, string> = {
  beauty: "None",
  layer: "No coat",
  dress: "No dress",
  top: "No top",
  bottom: "No bottoms",
  under: "None",
  shoes: "No shoes",
  bag: "No bag",
  accessory: "None",
  extra: "None",
};

/** For a part with nothing in it: what its button says, and an example. */
export const FIRST: Record<Slot, { add: string; like: string }> = {
  beauty: { add: "Add makeup or hair", like: "Red lipstick" },
  layer: { add: "Add a coat", like: "Camel coat" },
  dress: { add: "Add a dress", like: "Black dress" },
  top: { add: "Add a top", like: "Black turtleneck" },
  bottom: { add: "Add pants or a skirt", like: "Blue jeans" },
  // A bra and underwear are taken as given, so nothing asks for them.
  under: { add: "Add tights or socks", like: "Black tights" },
  shoes: { add: "Add shoes", like: "Ankle boots" },
  bag: { add: "Add a bag", like: "Black crossbody bag" },
  accessory: { add: "Add an accessory", like: "Gold earrings" },
  extra: { add: "Add something else", like: "Phone charger" },
};

// Words that say too little on their own: a "puffer jacket" is a "Puffer".
const PLAIN =
  /^(jackets?|tops?|shirts?|pants|trousers|boots?|shoes?|bags?|hats?|heels|sneakers|set|suit|outfit)$/i;
const ROOM = 11;

const isColor = (word: string) =>
  COLORS.some(([words]) => word.match(words)?.[0].length === word.length);
const title = (words: string) => words[0].toUpperCase() + words.slice(1);

/** One or two words for a small label: "Camel wool coat" is "Wool coat". */
export function shortName(name: string): string {
  const all = name.trim().split(/\s+/);
  const words = all.filter((word) => !isColor(word.toLowerCase()));
  const last = words.at(-1) ?? all.at(-1) ?? name;
  const before = words.at(-2);
  if (before && `${before} ${last}`.length <= ROOM) {
    return title(`${before} ${last}`);
  }
  return title(before && PLAIN.test(last) ? before : last);
}

/** The one word a piece goes by: "Plaid pleated skirt" is "Skirt". */
export function wordFor(name: string): string {
  const words = name.trim().split(/\s+/);
  const last = words.at(-1) ?? name;
  const before = words.at(-2);
  const says = before && PLAIN.test(last) && !isColor(before.toLowerCase());
  return title(says ? before : last);
}

/** What a piece is called whose own name doesn't say what it is. */
const PART: Partial<Record<Slot, string>> = {
  layer: "Coat",
  dress: "Dress",
  top: "Top",
  bottom: "Bottoms",
  shoes: "Shoes",
  bag: "Bag",
};

/**
 * What each piece on her is, in one word: "Coat", "Boots". Two of one kind go
 * by what sets them apart instead, and one with a name of its own by that:
 * "Lucky one", or "Dress" where it is too long.
 */
export function kindNames(
  pieces: { id: string; name: string; slot: Slot }[],
): Map<string, string> {
  const kinds = pieces.map(({ name, slot }) => {
    const words = name.match(/[\p{L}\d’'-]+/gu) ?? [name];
    const kind = words.findLast((word) => !isColor(word.toLowerCase()));
    if (kind && !slotByName(kind) && !brandSlot(kind)) {
      if (name.length <= ROOM) return title(name);
      if (PART[slot]) return PART[slot];
    }
    return title((kind ?? words[words.length - 1]).toLowerCase());
  });
  const short = shortNames(pieces);
  return new Map(
    pieces.map(({ id }, at) => {
      const isAlone = kinds.indexOf(kinds[at]) === kinds.lastIndexOf(kinds[at]);
      return [id, (!isAlone && short.get(id)) || kinds[at]];
    }),
  );
}

/**
 * Short names for pieces that hang side by side. Two that would read the same
 * go by what sets them apart, mostly the color: "Cream" and "Grey", under two
 * pictures of a sweater.
 */
export function shortNames(
  pieces: { id: string; name: string }[],
): Map<string, string> {
  const short = pieces.map((piece) => shortName(piece.name));
  return new Map(
    pieces.map((piece, place) => {
      const alike = pieces.filter(
        (_, at) => at !== place && short[at] === short[place],
      );
      if (alike.length === 0) return [piece.id, short[place]];
      const own = piece.name
        .trim()
        .split(/\s+/)
        .filter((word) =>
          alike.some(
            (other) =>
              !other.name
                .toLowerCase()
                .split(/\s+/)
                .includes(word.toLowerCase()),
          ),
        );
      const [first, second] = own;
      if (!first) return [piece.id, short[place]];
      const both = `${first} ${second}`;
      return [piece.id, title(second && both.length <= ROOM ? both : first)];
    }),
  );
}
