/** What she says of things: to pack, packed, taken out, left at home, bought. */
import { forWhom } from "@/features/packing/gift";
import { parseQuickAdd, withCommas } from "@/features/packing/quick-add";
import { guessBag } from "@/features/packing/room/where";
import { nameKey } from "@/features/packing/words";
import type { PackingItem, Person } from "@/lib/database.types";
import { bagCalled, thingsCalled, thingsLike } from "./called";
import { type Facts, MOST, row, soAlready, type Way, why } from "./facts";
import { amountsOf, moreIn } from "./how-many";
import type { BagNamed, Heard, Step } from "./steps";

const ALL =
  /^(?:everything(?: else)?|all(?: of)?(?: (?:it|that|them|my (?:things|stuff|clothes)))?|my (?:things|stuff))$/i;
/** What is left over once the others have their bag. */
const REST =
  /^(?:(?:everything|all) else|everything (?:that's |that is )?left(?: over)?|(?:all )?(?:of )?the (?:rest|others)(?: of (?:it|them|(?:(?:my|our|the) )?(?:things|stuff|clothes)))?|(?:all )?(?:of )?(?:my|our|the) other (?:things|stuff))$/i;
const isAll = (things: string) => ALL.test(things) || REST.test(things);

/** "Sam's jacket", "our toothpaste", "my boots", or just "boots". */
function whoseIs(
  words: string,
  { people, me, who }: Pick<Facts, "people" | "me" | "who">,
): { name: string; owner: string | null | undefined } {
  const text = words.trim().replace(/^and\s+/i, "");
  const [, named, theirs] = text.match(/^(\p{L}+)['’]s\s+(.+)$/u) ?? [];
  const isCalled = (first: string) => (person: Pick<Person, "name">) =>
    nameKey(person.name.split(" ")[0]) === nameKey(first);
  const person = named && people.find(isCalled(named));
  if (person) return { name: theirs, owner: person.id };
  // "A jacket for Sam", who is coming along. Mom is not, so that is a gift.
  const { name, for: whom } = forWhom(text);
  const goer = whom && people.find(isCalled(whom));
  if (goer) return { name, owner: goer.id };
  const [, whose, rest] = text.match(/^(my|our|the)\s+(.+)$/i) ?? [];
  if (/^my$/i.test(whose ?? "")) return { name: rest, owner: me ?? who };
  if (/^our$/i.test(whose ?? "")) return { name: rest, owner: null };
  return { name: rest ?? text, owner: undefined };
}

/** "A magnet and a postcard", "a scarf for Dad and fudge": each is a thing. */
const ONE_MORE =
  /(?:\s+and|\s*&)\s+(?=(?:an?|some|another|two|three|\d+)\s)|(?<=\sfor (?:my |our )?\p{L}+)\s+and\s+(?!(?:my |our )?\p{Lu}\p{Ll}+$)/giu;

type Named = {
  said: string;
  name: string;
  quantity: number;
  owner?: string | null;
  /** So many on top of those that are there. */
  more?: number;
};

/** Each thing in "my boots, two hats and Sam's jacket". */
export function named(things: string, facts: Facts): Named[] {
  return withCommas(things)
    .replace(ONE_MORE, ", ")
    .split(/[,;\n]+/)
    .flatMap((piece): Named[] => {
      const { name, owner } = whoseIs(piece, facts);
      const extra = moreIn(name);
      const [item] = extra ? parseQuickAdd(extra.name) : [];
      if (extra && item) {
        const { more } = extra;
        const said = piece.trim();
        return [{ said, name: item.name, quantity: more, owner, more }];
      }
      // Read once more by itself, "wallet phone charger" can turn out to be two.
      const items = parseQuickAdd(name);
      const said = (one: string) => (items.length > 1 ? one : piece.trim());
      return items.map((item) => ({ said: said(item.name), ...item, owner }));
    });
}

const ownerOf = ({ owner }: Named, { who }: Facts) =>
  owner === undefined ? who : owner;

/** Every thing on the list that "my boots and hat" means. */
export function meantThings(what: string, facts: Facts) {
  const found = named(what, facts).map((thing) => ({
    thing,
    items: thingsCalled(thing.name, facts.things, ownerOf(thing, facts)),
  }));
  return { found, items: found.flatMap(({ items }) => items) };
}

/** Everything of hers that is not ticked yet, or that is. */
function allOf(facts: Facts, isPacked: boolean): PackingItem[] {
  const owner = facts.me ?? facts.who;
  return facts.things.filter(
    ({ packed, person_id }) =>
      packed === isPacked && (owner === null || person_id === owner),
  );
}

/** Which of several is meant is asked, with all of them as an answer too. */
function whichOf(
  said: string,
  items: PackingItem[],
  as: (items: PackingItem[]) => Step,
): Heard {
  const same = new Set(items.map(({ name }) => nameKey(name))).size === 1;
  if (items.length === 1 || same || items.length > MOST) {
    return { said, may: [as(items)] };
  }
  return { said, may: [...items.map((item) => as([item])), as(items)] };
}

/**
 * "Put everything else in the suitcase" is what has no bag yet: the purse she
 * filled a minute ago stays as it is, and so does what she put in one just now.
 * Only where all of it has a bag, "everything" is all of it.
 */
function allInto(bag: BagNamed, things: string, said: string, facts: Facts) {
  const justNow = facts.soFar?.inBags ?? [];
  const elsewhere = [...allOf(facts, false), ...allOf(facts, true)].filter(
    ({ id, bag_id }) => bag_id !== bag.id && !justNow.includes(id),
  );
  const loose = elsewhere.filter(({ bag_id }) => bag_id === null);
  if (loose.length > 0) return row(said, { do: "place", items: loose, bag });
  if (elsewhere.length === 0) {
    return soAlready(`All of it is in ${bag.name} already.`);
  }
  return REST.test(things)
    ? soAlready("Everything is in a bag already.")
    : row(said, { do: "place", items: elsewhere, bag });
}

/** "Everything in the suitcase is packed" is not the purse. */
function allPacked(bag: BagNamed | null, said: string, facts: Facts) {
  const open = allOf(facts, false);
  const items = bag
    ? open.filter(({ bag_id }) => bag_id === null || bag_id === bag.id)
    : open;
  if (items.length > 0) {
    return row(said, {
      do: "tick",
      items,
      isPacked: true,
      ...(bag && { bag }),
    });
  }
  return soAlready(
    bag && open.length > 0
      ? `All of ${bag.name} is packed already.`
      : "Everything is packed already.",
  );
}

const noSuchBag = (name: string) =>
  `This trip has no bag called “${name.trim()}” yet.`;

export const pack: Way<"pack"> = (
  { things, bag: into, isPacked = false },
  said,
  facts,
) => {
  const { bags } = facts;
  const inBag = bagCalled(into, bags);
  const noBag = !inBag && into?.trim();
  const what = things.trim();
  if (isAll(what)) {
    if (isPacked) return allPacked(inBag ?? null, said, facts);
    if (!inBag) return why(into ? noSuchBag(into) : "");
    return allInto(inBag, what, said, facts);
  }
  const rows: Heard[] = [];
  const there: string[] = [];
  for (const thing of named(things, facts)) {
    const owner = ownerOf(thing, facts);
    const make = (): Step => ({
      do: "pack",
      name: thing.name,
      quantity: thing.quantity,
      who: owner,
      bag: inBag ?? guessBag(thing.name, null, bags, owner),
      isPacked,
      isGot: false,
      ...(noBag && { noBag }),
    });
    const found = thingsCalled(thing.name, facts.things, owner);
    const { more } = thing;
    // "Three sweaters", where one is on the list, says how many as well.
    const toBe = (now: number) => (more ? now + more : thing.quantity);
    const saysMany = more !== undefined || thing.quantity > 1;
    const amounts =
      saysMany && !isPacked && !into
        ? amountsOf(thing.name, facts, toBe).slice(0, MOST)
        : [];
    if (amounts.length > 0) {
      rows.push({ said: thing.said, may: amounts });
      continue;
    }
    if (!isPacked) {
      const named = found.filter(
        ({ name }) => nameKey(name) === nameKey(thing.name),
      );
      const same = named.filter(({ person_id }) => person_id === owner);
      if (!inBag) {
        if (same.length > 0) there.push(same[0].name);
        else rows.push({ said: thing.said, may: [make()] });
        continue;
      }
      // Into a bag goes what is on the list, whoever it belongs to. Only what
      // isn't there is new.
      const place = (items: PackingItem[]): Step => ({
        do: "place",
        items,
        bag: inBag,
      });
      const known = same.length > 0 ? same : named;
      const elsewhere = (known.length > 0 ? known : found).filter(
        ({ bag_id }) => bag_id !== inBag.id,
      );
      if (known.length === 0) {
        const like = elsewhere.slice(0, MOST - 1).map((item) => place([item]));
        rows.push({ said: thing.said, may: [...like, make()] });
      } else if (elsewhere.length > 0) {
        rows.push(whichOf(thing.said, elsewhere, place));
      } else there.push(known[0].name);
      continue;
    }
    const tick = (items: PackingItem[]): Step => ({
      do: "tick",
      items,
      isPacked,
      ...(inBag && { bag: inBag }),
    });
    const open = found.filter(
      ({ packed, bag_id }) => !packed || (inBag && bag_id !== inBag.id),
    );
    if (found.length > 0 && open.length === 0) there.push(found[0].name);
    else if (open.length > 0) rows.push(whichOf(thing.said, open, tick));
    else {
      const like = thingsLike(thing.name, facts.things)
        .filter(({ packed }) => !packed)
        .slice(0, MOST - 1);
      rows.push({
        said: thing.said,
        may: [...like.map((item) => tick([item])), make()],
      });
    }
  }
  if (rows.length > 0) return { rows };
  if (there.length === 0) return why("");
  if (noBag && !isPacked) {
    return why(noSuchBag(noBag));
  }
  return soAlready(
    isPacked ? "Packed already." : "On your packing list already.",
  );
};

/** "Take the scarf out", and not "I haven't packed the scarf yet". */
const TAKES_OUT = /\b(?:tak(?:e|ing)|took|get|pull) .+ (?:out|off)\b/i;

export const unpack: Way<"unpack"> = ({ things }, said, facts) => {
  if (isAll(things.trim())) {
    const items = allOf(facts, true);
    return items.length > 0
      ? row(said, { do: "tick", items, isPacked: false })
      : soAlready("Nothing is packed yet.");
  }
  const { found, items } = meantThings(things, facts);
  if (items.length === 0) return notListed(things);
  const rows = found.flatMap(({ thing, items: some }) => {
    const packed = some.filter((item) => item.packed);
    return packed.length > 0
      ? whichOf(thing.said, packed, (these) => ({
          do: "tick",
          items: these,
          isPacked: false,
        }))
      : [];
  });
  if (rows.length > 0) return { rows };
  // Out of a bag it was never in: off the list, then.
  return TAKES_OUT.test(said)
    ? row(said, { do: "leave", items })
    : soAlready("Not packed yet.");
};

const notListed = (what: string) =>
  why(
    `Nothing on your packing list is called “${what.replace(/^(?:the|my|our)\s+/i, "")}”.`,
  );

export const leave: Way<"leave"> = (meaning, _said, facts) => {
  // "Not taking the scarf or the gloves" is both of them.
  const things = meaning.things.replace(/\s+(?:or|nor)\s+/gi, " and ");
  const { found, items } = meantThings(things, facts);
  if (items.length === 0) {
    const gone = named(things, facts).flatMap(({ name }) =>
      thingsCalled(name, facts.gone, undefined),
    );
    return gone.length > 0
      ? soAlready("Staying at home already.")
      : notListed(things);
  }
  const rows = found.flatMap(({ thing, items: some }) =>
    some.length > 0
      ? whichOf(thing.said, some, (these) => ({ do: "leave", items: these }))
      : [],
  );
  return { rows };
};

export const get: Way<"get"> = ({ things, isToCome }, _said, facts) => {
  const rows = named(things, facts).map((thing): Heard => {
    const owner = ownerOf(thing, facts);
    return {
      said: thing.said,
      may: [
        {
          do: "pack",
          name: thing.name,
          quantity: thing.quantity,
          who: owner,
          bag: guessBag(thing.name, null, facts.bags, owner),
          isPacked: false,
          isGot: isToCome || facts.isUnderWay,
        },
      ],
    };
  });
  return rows.length > 0 ? { rows } : why("");
};
