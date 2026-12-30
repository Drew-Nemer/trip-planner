/**
 * Changes how a piece looks, one detail at a time, and keeps its name true to
 * it. A tap in the Change panel, "make the black dress red" and a new name
 * typed for it all end here.
 */
import { fileItem } from "@/features/packing/words";
import { slotByName } from "../garments";
import { brandSlot } from "./brands";
import { COLORS, type CroquisSlot, type Look, lookFor } from "./croquis";
import {
  type Changes,
  change,
  changesBetween,
  lookWith,
  plainName,
  readChanges,
} from "./details";
import { colorName, renamed } from "./rename";

/** A piece as it should be kept: its name, and what the name leaves out. */
export type Restyled = { name: string; look: Changes | null };

/** What a look needs besides its name to be drawn again exactly. */
export function restyled(look: Look, slot: CroquisSlot): Restyled {
  const { name, is } = look;
  const read = lookFor(is ?? name, slot);
  const left: Changes = read ? changesBetween(read, look) : {};
  if (is) left.is = is;
  return { name, look: Object.keys(left).length > 0 ? left : null };
}

/** The look with one detail picked, or the same one if that changes nothing. */
export function withDetail(
  look: Look,
  slot: CroquisSlot,
  key: string,
  value: string,
): Look {
  const next = change(look, key, value);
  if (next === look) return look;
  const called = renamed(look.is ?? look.name, slot, look, next, key);
  const kept = restyled(
    look.is
      ? { ...next, name: recolored(look.name, look, next), is: called }
      : { ...next, name: called },
    slot,
  );
  return lookWith(kept.name, slot, kept.look) ?? next;
}

/** A name of their own keeps its words, but "The white one" can turn red. */
function recolored(name: string, from: Look, to: Look): string {
  if (from.color === to.color) return name;
  return name.replace(
    new RegExp(`\\b${colorName(from.color)}\\b`, "i"),
    (found, at: number) => {
      const shade = colorName(to.color);
      return at === 0 && found ? capital(shade) : shade;
    },
  );
}

const capital = (words: string) => words[0].toUpperCase() + words.slice(1);

/** The color in these words, as they say it: "gold". */
const shadeIn = (words: string) =>
  COLORS.map(([shade]) => words.match(shade)?.[0]).find(Boolean);

/** What words say that the plain name of the piece doesn't. */
function saidIn(words: string, plain: Look, slot: CroquisSlot): Changes {
  const said = lookFor(words, slot);
  if (!said) return {};
  const { color: _, ...rest } = changesBetween(plain, said);
  // Boots are brown when nobody says so. Only what was said counts, and it
  // does where it is what they would be anyway.
  return shadeIn(words) ? { ...rest, color: said.color } : rest;
}

type Piece = { name: string; slot: CroquisSlot; look: unknown };

/**
 * What words say of how this piece looks, and nothing it is without them.
 * Null for a piece nothing says of what it is.
 */
function saidOf(piece: Piece, words: string): Changes | null {
  const { slot } = piece;
  const noun = plainName(piece).trim().split(/\s+/).at(-1) ?? "";
  const plain = lookFor(noun, slot);
  if (!plain) return null;
  const together = saidIn(`${words} ${noun}`, plain, slot);
  return Object.keys(together).length > 0 || slotByName(words) !== slot
    ? together
    : saidIn(words, plain, slot);
}

/** What kind it is comes first, because the rest depends on it. */
const kindFirst = (said: Changes) =>
  Object.entries(said).sort(
    ([a], [b]) => Number(b === "kind") - Number(a === "kind"),
  );

/**
 * A piece the way it was said to look: "red velvet" for a black dress, "with
 * long sleeves", or "a jumpsuit". Null when the words say nothing of how a
 * piece like it can look, or it looks like that already.
 */
export function styledAs(piece: Piece, words: string): Restyled | null {
  const now = lookWith(piece.name, piece.slot, piece.look);
  const said = saidOf(piece, words);
  if (!now || !said) return null;
  const next = kindFirst(said).reduce(
    (last, [key, value]) => withDetail(last, piece.slot, key, value),
    now,
  );
  if (next === now) return null;
  return restyled(inTheirWords(next, words), piece.slot);
}

/** Words that fit many kinds of a piece: "Dancing shoes" can be boots. */
const FITS_ANY =
  /^(shoes?|tops?|bags?|bottoms?|pants|trousers|hats?|clothes|pieces?|ones?|things?)$/;
/** Words for the plainest of a kind: a "Lucky sweater" can be a turtleneck. */
const PLAINEST = /^(sweater|shirt|dress|skirt|coat|jacket|boots?)$/;

/** Said of how a coat feels far more often than of lingerie. */
const NO_PART = /\bteddy\b/gi;

/**
 * The part of the body a name says by itself, if it does. "Black dress" does,
 * "The fluffy one", "My teddy" and "Levi's" don't.
 */
export const partSaid = (name: string): CroquisSlot | null =>
  slotByName(name.replace(NO_PART, ""));

/** Whether it says this part. "Levi's" do on the legs, and no jacket's name. */
const isSaid = (name: string, slot: CroquisSlot) =>
  (partSaid(name) ?? brandSlot(name)) === slot;

const kindOf = (look: Look | null) =>
  look && look.draw + ("style" in look ? look.style : "");

/** All that is drawn of a look, whatever it is called. */
const drawing = ({ name: _, is: __, brand: ___, ...look }: Look) =>
  JSON.stringify(
    Object.entries(look)
      .filter(([, value]) => value)
      .sort(),
  );

/**
 * What a name says of a piece on this part of the body: how it looks, and
 * whether it says which kind of piece it is or leaves that open. Words count,
 * not what goes without saying: "Lucky sweater" says nothing of a neckline.
 */
function readName(name: string, slot: CroquisSlot, is: string) {
  const nounOf = (words: string[]) =>
    words.findLast((word) => isSaid(word, slot)) ?? "";
  const words = name.toLowerCase().split(/\s+/);
  const noun = nounOf(words);
  const before = nounOf(is.toLowerCase().split(/\s+/));
  const [own, last] = [lookFor(noun, slot), lookFor(before, slot)];
  const isOpen =
    noun === before ||
    FITS_ANY.test(noun) ||
    (PLAINEST.test(noun) && kindOf(own) === kindOf(last));
  const plain = isOpen ? own : (last ?? own);
  const says = noun && plain ? saidIn(words.join(" "), plain, slot) : {};
  return { says, isOpen };
}

/** The color of "The black one". "Midnight" on its own may be anything. */
function colorSaid(name: string): string | undefined {
  const words = name.toLowerCase().split(/\s+/);
  const before = words.slice(0, -1).join(" ");
  const shade = FITS_ANY.test(words.at(-1) ?? "") && shadeIn(before);
  return shade && before.endsWith(shade) ? shade : undefined;
}

/** What to keep of a thing without a picture: what it is, if need be. */
function undrawn(look: unknown, name: string, is: string): Changes | null {
  const { is: _, ...left } = readChanges(look) ?? {};
  const noun = is.toLowerCase().split(/\s+/).at(-1) ?? "";
  const saysIt =
    partSaid(name) ||
    fileItem(name).category !== "other" ||
    name.toLowerCase().includes(noun);
  if (!saysIt) left.is = is;
  return Object.keys(left).length > 0 ? left : null;
}

/**
 * A piece under the name someone typed for it. It goes on looking as it did,
 * except for what the new name says and the old one didn't: a black dress
 * called "Lucky dress" stays black, called "Green dress" it is green. When the
 * name leaves open what the piece is, `look.is` says that from then on. A name
 * that says it is something else altogether is read anew.
 */
export function calledNow(piece: Piece, typed: string): Restyled {
  const name = typed.trim();
  const { slot } = piece;
  const now = lookWith(piece.name, slot, piece.look);
  const is = plainName(piece);
  if (!now) return { name, look: undrawn(piece.look, name, is) };
  const { says, isOpen } = readName(name, slot, is);
  const had = readName(is, slot, is).says;
  const next = kindFirst(says)
    .filter(([key, value]) => had[key] !== value)
    .reduce((last, [key, value]) => change(last, key, value), now);
  /** Drawn from the new name, or from what it is where that doesn't do. */
  const drawnAs = (look: Look, plain?: string) =>
    restyled({ ...look, name, is: plain }, slot);

  const part = partSaid(name);
  if (part && part !== slot) {
    return isSaid(is, slot) ? { name, look: null } : drawnAs(next);
  }
  if (isSaid(name, slot)) {
    if (kindOf(lookFor(name, slot)) === kindOf(next)) {
      const own = drawnAs(next);
      const again = lookWith(name, slot, own.look);
      const isTrue = again && drawing(again) === drawing(next);
      return isTrue || !isOpen ? own : drawnAs(next, is);
    }
    if (!isOpen) return { name, look: null };
  }
  const shade = colorSaid(name);
  const color = shade && saidOf(piece, shade)?.color;
  const before = { ...now, name: is, is: undefined };
  const same = color ? withDetail(before, slot, "color", color) : before;
  return drawnAs(same, same.name);
}

/** "Gold heels", where a tap on the same color would call them mustard. */
function inTheirWords(look: Look, words: string): Look {
  const shade = shadeIn(words)?.toLowerCase();
  if (!shade) return look;
  const said = (name: string) =>
    name.replace(
      new RegExp(`\\b${colorName(look.color)}\\b`, "i"),
      (found, at: number) => (at === 0 && found ? capital(shade) : shade),
    );
  return look.is
    ? { ...look, name: said(look.name), is: said(look.is) }
    : { ...look, name: said(look.name) };
}
