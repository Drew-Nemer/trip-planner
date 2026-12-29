/**
 * Changes how a piece looks, one detail at a time, and keeps its name true to
 * it. A tap in the Change sheet and "make the black dress red" both end here.
 */
import { slotByName } from "../garments";
import { COLORS, type CroquisSlot, type Look, lookFor } from "./croquis";
import { type Changes, change, changesBetween, lookWith } from "./details";
import { colorName, renamed } from "./rename";

/** A piece as it should be kept: its name, and what the name leaves out. */
export type Restyled = { name: string; look: Changes | null };

/** What a look needs besides its name to be drawn again exactly. */
export function restyled(look: Look, slot: CroquisSlot): Restyled {
  const read = lookFor(look.name, slot);
  const left = read ? changesBetween(read, look) : {};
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

/**
 * A piece the way it was said to look: "red velvet" for a black dress, "with
 * long sleeves", or "a jumpsuit". Null when the words say nothing of how a
 * piece like it can look, or it looks like that already.
 */
export function styledAs(
  { name, slot, look }: { name: string; slot: CroquisSlot; look: unknown },
  words: string,
): Restyled | null {
  const now = lookWith(name, slot, look);
  const noun = name.trim().split(/\s+/).at(-1) ?? "";
  const plain = lookFor(noun, slot);
  if (!now || !plain) return null;
  const together = saidIn(`${words} ${noun}`, plain, slot);
  const said =
    Object.keys(together).length > 0 || slotByName(words) !== slot
      ? together
      : saidIn(words, plain, slot);
  // What kind it is comes first, because the rest depends on it.
  const next = Object.entries(said)
    .sort(([a], [b]) => Number(b === "kind") - Number(a === "kind"))
    .reduce((last, [key, value]) => withDetail(last, slot, key, value), now);
  if (next === now) return null;
  return restyled(inTheirWords(next, words), slot);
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
