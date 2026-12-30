/**
 * What is said of clothes that are there already, typed or dictated where a
 * new piece would be: "make the jeans black and the boots white", "take off
 * the jacket". It would stand on the packing list as a piece otherwise.
 */
import { findThings } from "@/features/packing/typing";
import type { PackingItem } from "@/lib/database.types";
import { type Restyled, styledAs } from "./croquis/restyle";
import { slotByName, slotFor } from "./garments";

const FILLERS =
  /^(?:(?:u+m+|u+h+|hey|oh|so|well|no|wait|sorry|actually|maybe|please|okay|ok|now|and|then|also|just|(?:can|could|would) (?:you|we)|let['’]?s)[,\s]+)+/i;
const AFTER =
  /(?:\s+instead of .+|[,\s]+(?:please|instead|now|then|thanks|thank you|actually))+$|[\s.!?]+$/i;

/** Before the name of a piece that is there: "the jeans", "both boots". */
const THE =
  "(?:all |both )?(?:the|my|her|his|their|this|that|these|those|both)";
const IT = /^(?:it|them|this|that|these|those)(?: one)?$/i;
const PIECE = `(?:${THE} .+?|it|them|this|that|these|those)`;

/** Only these words touch what is there. Everything else is a new piece. */
const MAKE = /^(?:make|turn|change|paint)\s+(.+)$/i;
const TAKES_OFF = /^take\s+off\s+(.+)$|^take\s+(.+?)\s+off$|^remove\s+(.+)$/i;

/** Another piece it is said of, or another thing to do. */
const NEXT = new RegExp(
  `(?:\\s*,)?\\s+(?:and|then|but)\\s+(?=(?:then |also )?(?:${THE}|make|turn|change|take|remove|add|put)\\s)|\\s*[,;]\\s*(?=(?:${THE}|make|turn|change|take|remove|add|put)\\s)`,
  "i",
);
/** Before the words for how it looks: "to black", "look red", "a bit longer". */
const LEAD =
  /^(?:(?:to|into|look|be|in|an?|all|actually|really|more|rather)\s+)+/i;
const THE_COLOR = /^(?:the )?colou?r of\s+/i;

/** What someone may call the one coat she wears, whatever its name is. */
const PLAIN = /^(?:coat|jacket|top|shirt|pants|trousers|shoes)$/i;

const EVERYTHING = /^(?:everything|all of it|it all|(?:the|my) whole \w+)\s/i;
const NOT_YET = "Nothing changed yet.";

type Meant = { id: string; was: string } & Restyled;
export type Said = { restyled: Meant[]; off: PackingItem[] } | { why: string };

/** Where it goes or when it is worn, which says nothing of how it looks. */
const NO_LOOK =
  /\b(?:there|here|for|at|bags?|(?:suit)?case|carry-?on|closet|list|too|tonight|tomorrow|\w+day)\b/i;

type Closet = {
  worn: PackingItem[];
  /** Looked through after those. */
  closet: PackingItem[];
  /** The piece she tapped, or the only one she wears. */
  it?: PackingItem;
};

const isThere = new RegExp(`^${PIECE}(?:\\s|$)`, "i");
const withoutThe = (what: string) =>
  what.replace(new RegExp(`^${THE}\\s+`, "i"), "");

function called(what: string, { worn, closet, it }: Closet): PackingItem[] {
  if (IT.test(what)) return it ? [it] : [];
  const name = withoutThe(what);
  for (const some of [worn, closet]) {
    const found = findThings(some, name);
    if (found.length > 0) return found;
  }
  if (!PLAIN.test(name)) return [];
  const alike = worn.filter((piece) => slotFor(piece) === slotByName(name));
  return alike.length === 1 ? alike : [];
}

const notThere = (what: string) => ({
  why: `Nothing in the closet is called “${withoutThe(what)}”.`,
});

/** "The black dress red velvet": as much of it as is the name of a piece. */
function restyle(
  said: string,
  closet: Closet,
): (Meant & { as: string }) | { why: string } {
  if (EVERYTHING.test(said)) {
    return { why: `${NOT_YET} One piece at a time, please.` };
  }
  const words = said.split(/\s+/);
  let found: PackingItem | undefined;
  for (let many = words.length - 1; many > 0; many--) {
    const as = words.slice(many).join(" ").replace(LEAD, "");
    // "The red sweater" is no other red thing: what it is has to be said.
    const what = words.slice(0, many);
    if (!IT.test(what.join(" ")) && !what.some((word) => slotByName(word)))
      continue;
    for (const piece of called(what.join(" "), closet)) {
      const slot = slotFor(piece);
      // "Black and white boots" with it: whose is the black?
      const [, other] =
        as.match(/\b(?:and|with|over|under|plus)\s+(.+)$/i) ?? [];
      const goes = other && slotByName(other);
      if (goes && goes !== slot)
        return { why: `${NOT_YET} One piece at a time, please.` };
      const next =
        !NO_LOOK.test(as) &&
        styledAs({ ...piece, slot }, as.replace(/\s+ones?$/i, ""));
      if (next) return { id: piece.id, was: piece.name, as, ...next };
      found ??= piece;
    }
  }
  return found
    ? { why: `${found.name} can’t be drawn like that, or is already.` }
    : notThere(said);
}

/**
 * What changes, or why it can't. Null when the words say nothing of the kind
 * and name a new piece.
 */
export function restyleSaid(text: string, closet: Closet): Said | null {
  const restyled = new Map<string, Meant>();
  const off = new Map<string, PackingItem>();
  /** "The boots white" after "make the jeans black" is to be made too. */
  let doing: "looks" | "off" | null = null;
  /** "The jeans" of "make the jeans and the boots black". */
  let named: string[] = [];
  for (const part of text.trim().replace(FILLERS, "").split(NEXT)) {
    const said = part
      .replace(FILLERS, "")
      .replace(AFTER, "")
      .replace(AFTER, "");
    const [, ...taken] = said.match(TAKES_OFF) ?? [];
    const looks = said.match(MAKE);
    const isNext = doing && isThere.test(said);
    const what = (
      taken.find(Boolean) ??
      looks?.[1] ??
      (isNext ? said : "")
    ).replace(THE_COLOR, "");
    if (!what) {
      return doing
        ? { why: `${NOT_YET} Say “${part.trim()}” by itself.` }
        : null;
    }
    doing = taken.length > 0 ? "off" : looks ? "looks" : doing;
    // As they are by now: "make the jeans black and the jeans wide".
    const now = (some: PackingItem[]) =>
      some.map((piece) => {
        const next = restyled.get(piece.id);
        return next ? { ...piece, name: next.name, look: next.look } : piece;
      });
    if (doing === "off") {
      const [piece] = called(what, closet).filter((one) =>
        closet.worn.includes(one),
      );
      if (piece) off.set(piece.id, piece);
      else if (off.size > 0 || isThere.test(what)) {
        return { why: `“${withoutThe(what)}” isn’t on right now.` };
      } else return null;
      continue;
    }
    const nowOn = () => ({
      worn: now(closet.worn),
      closet: now(closet.closet),
      it: closet.it && now([closet.it])[0],
    });
    const lastWord = what.split(/\s+/).at(-1) ?? "";
    if (
      slotByName(lastWord) &&
      isThere.test(what) &&
      called(what, nowOn())[0]
    ) {
      const whole = restyle(what, nowOn());
      if ("why" in whole) {
        named.push(what);
        continue;
      }
    }
    const meant = [what];
    for (const said of meant) {
      const next = restyle(said, nowOn());
      if ("why" in next) {
        // "Make up bag" is no wish.
        const isWish = isThere.test(said) || EVERYTHING.test(said);
        return isWish || restyled.size > 0 ? next : null;
      }
      const { as, ...changed } = next;
      const was = restyled.get(next.id)?.was ?? next.was;
      restyled.set(next.id, { ...changed, was });
      meant.push(...named.map((name) => `${name} ${as}`));
      named = [];
    }
  }
  if (named.length > 0) {
    return { why: `${NOT_YET} Say how “${withoutThe(named[0])}” should look.` };
  }
  return { restyled: [...restyled.values()], off: [...off.values()] };
}
