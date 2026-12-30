/**
 * Changes how a piece looks, one detail at a time, and keeps its name true to
 * it. A tap in the Change panel, "make the black dress red" and a new name
 * typed for it all end here.
 */
import { slotByName } from "../garments";
import { COLORS, type CroquisSlot, type Look, lookFor } from "./croquis";
import {
  type Changes,
  change,
  changesBetween,
  lookWith,
  readChanges,
} from "./details";
import { colorName, renamed } from "./rename";

/** A piece as it should be kept: its name, and what the name leaves out. */
export type Restyled = { name: string; look: Changes | null };

/** What a look needs besides its name to be drawn again exactly. */
export function restyled(look: Look, slot: CroquisSlot): Restyled {
  const read = lookFor(look.name, slot);
  const before = !read && look.as ? lookFor(look.as, slot) : null;
  const left: Changes = read
    ? changesBetween(read, look)
    : before && look.as
      ? { ...changesBetween(before, look), as: look.as }
      : {};
  return {
    name: look.name,
    look: Object.keys(left).length > 0 ? left : null,
  };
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
  const called = renamed(look.name, slot, look, next, key);
  const kept = restyled({ ...next, name: called }, slot);
  return lookWith(called, slot, kept.look) ?? next;
}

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
 * Null for a piece whose own name doesn't say what it is.
 */
function saidOf({ name, slot }: Piece, words: string): Changes | null {
  const noun = name.trim().split(/\s+/).at(-1) ?? "";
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
const FITS_MANY =
  /\b(shoes?|tops?|bags?|bottoms?|pants|trousers|clothes|pieces?|ones?|things?)$/;

/**
 * A piece under the name someone typed for it. It goes on looking as it did,
 * except for what the new name says and the old one didn't: a black dress
 * called "Lucky dress" stays black, called "Green dress" it is green.
 */
export function calledNow(piece: Piece, typed: string): Restyled {
  const name = typed.trim();
  const { slot } = piece;
  const now = lookWith(piece.name, slot, piece.look);
  if (!now) return { name, look: readChanges(piece.look) };
  const as = now.as ?? piece.name;
  const says = (words: string) =>
    saidOf(
      { ...piece, name: as },
      words.toLowerCase().replace(FITS_MANY, "").trim(),
    ) ?? {};
  const had = says(as);
  const next = kindFirst(says(name))
    .filter(([key, value]) => had[key] !== value)
    .reduce((last, [key, value]) => change(last, key, value), now);
  return restyled({ ...next, name, as }, slot);
}

/** "Gold heels", where a tap on the same color would call them mustard. */
function inTheirWords(look: Look, words: string): Look {
  const shade = shadeIn(words)?.toLowerCase();
  if (!shade) return look;
  const name = look.name.replace(
    new RegExp(`\\b${colorName(look.color)}\\b`, "i"),
    (found, at: number) =>
      at === 0 && found ? shade[0].toUpperCase() + shade.slice(1) : shade,
  );
  return { ...look, name };
}
