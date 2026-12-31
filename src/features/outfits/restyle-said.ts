/**
 * What is said of clothes that are there already, typed or dictated where a
 * new piece would be: "make the jeans black and the boots white", "take off
 * the jacket". It would stand on the packing list as a piece otherwise.
 */
import { findThings } from "@/features/packing/typing";
import { nameKey } from "@/features/packing/words";
import type { PackingItem } from "@/lib/database.types";
import { brandEnding, brandSlot } from "./croquis/brands";
import { plainName } from "./croquis/details";
import { nounOf } from "./croquis/rename";
import { type Restyled, styledAs } from "./croquis/restyle";
import { slotByName, slotFor } from "./garments";
import { withoutWearing } from "./sets";
import { sameName } from "./typed";

const FILLERS =
  /^(?:(?:u+m+|u+h+|hey|oh|so|well|no|wait|sorry|actually|maybe|please|okay|ok|now|and|then|also|just|(?:can|could|would) (?:you|we)|let['’]?s)[,\s]+)+/i;
const AFTER =
  /(?:\s+instead of .+|[,\s]+(?:please|instead|now|then|thanks|thank you|actually))+$|[\s.!?]+$/i;

/** Before the name of a piece that is there: "the jeans", "both boots". */
const THE =
  "(?:all |both )?(?:the|my|her|his|their|this|that|these|those|both)";
/** What a wish for another thing to happen starts with. */
const DO =
  "make|turn|change|swap|switch|replace|exchange|trade|take|remove|add|put";
const IT = /^(?:it|them|this|that|these|those)(?: one)?$/i;
const PIECE = `(?:${THE} .+?|it|them|this|that|these|those)`;

/** Only these words touch what is there. Everything else is a new piece. */
const MAKE = /^(?:make|turn|change|paint)\s+(.+)$/i;
/** "Swap the boots for the uggs", "change the boots to the uggs". */
const SWAPS =
  /^(swap|switch|replace|exchange|trade|change)\s+(?:out\s+)?(.+?)\s+(?:to|into|for|with)\s+(.+)$/i;
/** "The jeans for the leggings", said after another swap. */
const NEXT_SWAP = /^(.+?)\s+(?:to|for|with)\s+(.+)$/i;
/** And after "make the jeans black": "the boots to the uggs". */
const NEXT_CHANGE = /^(.+?)\s+to\s+(.+)$/i;
/** "The uggs instead of the boots", and no "make it black instead of blue". */
const INSTEAD_OF =
  /^(?!(?:make|turn|change|paint|take|remove)\s)(.+?)\s+instead\s+of\s+(.+?)(?:\s+please)?[\s.!?]*$/i;
/** "Swap the boots and the uggs", with nothing more to it. */
const ONE = `${THE}\\s+(?:(?!\\b(?:and|for|to|with)\\b).)+`;
const SWAP_TWO = new RegExp(
  `^((?:swap|switch|exchange|trade)\\s+(?:out\\s+)?)(${ONE}?)\\s+(?:and|with)\\s+(${ONE})$`,
  "i",
);
/** "Swap the boots", and not for what. */
const SWAP_ONE = new RegExp(
  `^(?:swap|switch|replace|exchange|trade)\\s+(?:out\\s+)?(${PIECE})$`,
  "i",
);
/** The outfit is for dinner already. */
const FOR_WHEN = /\s+(?:for|at|on|tonight|tomorrow)\b.*$/i;
const TAKES_OFF = /^take\s+off\s+(.+)$|^take\s+(.+?)\s+off$|^remove\s+(.+)$/i;

/** Another piece it is said of, or another thing to do. */
const NEXT = new RegExp(
  `(?:\\s*,)?\\s+(?:and|then|but)\\s+(?=(?:then |also )?(?:${THE}|${DO})\\s)|\\s*[,;]\\s*(?=(?:${THE}|${DO})\\s)`,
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
export type Said =
  | {
      restyled: Meant[];
      off: PackingItem[];
      /** What is there already and goes on instead. */
      on: PackingItem[];
    }
  | { why: string };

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
const ONE_OF = /^(?:one|some|either|a pair) of\s+/i;
/** Neither says which one, only how many. */
const A = /^(?:an?|one|some)\s+/i;

const isGarment = (word: string) =>
  Boolean(slotByName(word) ?? brandSlot(word));

/** Those with these words in their name, "hoodie" also for one of several. */
function having(words: string, things: PackingItem[]): PackingItem[] {
  const found = findThings(things, words);
  return found.length > 0 ? found : findThings(things, nameKey(words));
}

function called(what: string, { worn, closet, it }: Closet): PackingItem[] {
  if (IT.test(what)) return it ? [it] : [];
  const name = withoutThe(what);
  for (const some of [worn, closet]) {
    const found = having(name, some);
    if (found.length > 0) return found;
  }
  if (!PLAIN.test(name)) return [];
  const alike = worn.filter((piece) => slotFor(piece) === slotByName(name));
  return alike.length === 1 ? alike : [];
}

/**
 * What is there already for the words after "for" or "to", one she isn't
 * wearing first. "The boots" are any boots of hers, "red boots" only the ones
 * that are called so.
 */
function goesOn(
  words: string,
  { worn, closet }: Closet,
  off?: PackingItem,
): PackingItem | undefined {
  const what = words.replace(ONE_OF, "");
  const noun = off && nounOf(plainName(off), slotFor(off));
  // "The black ones" for the jeans are black jeans.
  const name = withoutThe(what)
    .replace(A, "")
    .replace(/\bones?$/i, (one) => noun ?? one);
  const others = closet.filter(({ id }) => id !== off?.id);
  const same = others.filter((piece) => sameName(piece.name, name));
  const meant =
    same.length > 0 || !isThere.test(what) ? same : having(name, others);
  return (
    meant.find(({ id }) => !worn.some((piece) => piece.id === id)) ?? meant[0]
  );
}

/**
 * Whether "change the boots to …" goes on with another piece, and not with
 * how the boots should look: "the uggs" and "red heels", but not "ankle
 * boots", "red" or "a pair with buckles".
 */
function isAnother(words: string, now?: PackingItem): boolean {
  const name = withoutThe(words).replace(A, "");
  const slot = slotByName(name) ?? brandSlot(name);
  if (!slot) return false;
  if (isThere.test(words) || brandEnding(name)?.isThing) return true;
  const noun = nounOf(name, slot);
  return (
    noun !== null && (!now || noun !== nounOf(plainName(now), slotFor(now)))
  );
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
    // "The red sweater" is no other red thing: what it is has to be said, or
    // all of a name she gave it, like "the fluffy one".
    const what = words.slice(0, many).join(" ");
    const isSaid =
      IT.test(what) ||
      what.split(" ").some(isGarment) ||
      closet.closet.some(({ name }) => sameName(name, what));
    if (!isSaid) continue;
    for (const piece of called(what, closet)) {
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

/** Two of hers to swap, with the one she has on first, as it is said mostly. */
function inOrder(said: string, closet: Closet): string {
  const [, swap, one, two] =
    said.replace(AFTER, "").replace(AFTER, "").match(SWAP_TWO) ?? [];
  if (!swap || ![one, two].every((what) => called(what, closet)[0])) {
    return said;
  }
  const [first, second] = [one, two].map(
    (what) => called(what, { ...closet, closet: [] })[0],
  );
  // With both on her there is nothing to swap, so it is asked for what.
  if (first && second && first.id !== second.id) return `${swap}${one}`;
  return second && !first
    ? `${swap}${two} for ${one}`
    : `${swap}${one} for ${two}`;
}

/**
 * What changes, or why it can't. Null when the words say nothing of the kind
 * and name a new piece.
 */
export function restyleSaid(text: string, closet: Closet): Said | null {
  const restyled = new Map<string, Meant>();
  const off = new Map<string, PackingItem>();
  const on = new Map<string, PackingItem>();
  /** "The boots white" after "make the jeans black" is to be made too. */
  let doing: "looks" | "off" | "swap" | null = null;
  /** "Change" can go on with a color, "swap" only with another piece. */
  let verb = "change";
  /** "The jeans" of "make the jeans and the boots black". */
  let named: string[] = [];
  const parts = inOrder(text.trim().replace(FILLERS, ""), closet).split(NEXT);
  for (const [at, part] of parts.entries()) {
    const said = part
      .replace(FILLERS, "")
      .replace(AFTER, "")
      .replace(AFTER, "");
    const byItself = { why: `${NOT_YET} Say “${part.trim()}” by itself.` };
    const swaps = said.match(SWAPS);
    if (swaps) verb = swaps[1].toLowerCase();
    const isMore = doing && doing !== "off" && isThere.test(said);
    const next =
      isMore && said.match(doing === "swap" ? NEXT_SWAP : NEXT_CHANGE);
    const [, instead, of] = part.replace(FILLERS, "").match(INSTEAD_OF) ?? [];
    const [from, to] = of
      ? [of, withoutWearing(instead)]
      : (swaps?.slice(2) ?? (next || []).slice(1));
    if (to) {
      const [now] = called(from, { ...closet, closet: [] });
      const [was = now] = called(from, closet);
      const other =
        goesOn(to, closet, now) ??
        goesOn(to.replace(FOR_WHEN, ""), closet, now);
      if (other) {
        on.set(other.id, other);
        if (now) off.set(now.id, now);
        doing = "swap";
        continue;
      }
      if (now && goesOn(to, { worn: [], closet: [now] })) {
        return { why: `Already on: ${now.name}.` };
      }
      // One that isn't there yet is typed like any new piece.
      if (verb !== "change" || isAnother(to, was)) return doing && byItself;
    } else if (isMore && doing === "swap") {
      const other = goesOn(said, closet);
      if (!other) return at === 1 ? null : byItself;
      on.set(other.id, other);
      continue;
    }
    const [, alone] = said.match(SWAP_ONE) ?? [];
    if (alone) {
      const what = withoutThe(alone);
      return { why: `${NOT_YET} Say what goes on instead of “${what}”.` };
    }
    const [, ...taken] = said.match(TAKES_OFF) ?? [];
    const looks = said.match(MAKE);
    const isNext = doing && isThere.test(said);
    const what = (
      taken.find(Boolean) ??
      looks?.[1] ??
      (isNext ? said : "")
    ).replace(THE_COLOR, "");
    if (!what) {
      return doing && byItself;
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
  const goOn = [...on.values()];
  const isOn = ({ id }: PackingItem) =>
    closet.worn.some((piece) => piece.id === id);
  if (restyled.size + off.size === 0 && goOn.length > 0 && goOn.every(isOn)) {
    return { why: `Already on: ${goOn.map(({ name }) => name).join(", ")}.` };
  }
  return {
    restyled: [...restyled.values()],
    off: [...off.values()].filter(({ id }) => !on.has(id)),
    on: goOn,
  };
}
