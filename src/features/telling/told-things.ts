/** What she says of things: to pack, packed, taken out, left at home, bought. */

import { forWhom } from "@/features/packing/gift";
import { isToPack } from "@/features/packing/leg";
import { parseQuickAdd, withCommas } from "@/features/packing/quick-add";
import { guessBag } from "@/features/packing/room/where";
import { isKnownThing, nameKey } from "@/features/packing/words";
import type { PackingItem, Person } from "@/lib/database.types";
import {
  type AllOfIt,
  allOfIt,
  andAllOfIt,
  apartFrom,
  bagItself,
  isAllUnclear,
  isTakenOut,
  namedBeside,
  STAYS_OUT,
} from "./all-of-it";
import { bagCalled, thingsCalled, thingsLike } from "./called";
import {
  type Facts,
  MOST,
  row,
  soAlready,
  type Way,
  type Worked,
  why,
} from "./facts";
import { amountsOf, moreIn } from "./how-many";
import { isForLater } from "./not-packed";
import type { BagNamed, Heard, Step } from "./steps";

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
  /** "All the sweaters", "both hats": none of them is meant alone. */
  isEvery?: boolean;
};

const EVERY =
  /^(?:and\s+)?(?:both(?: of)?(?: (?:the|my|our|these|those))?|all(?: of)? (?:the|my|our|these|those)|all(?= (?:two|three|four|five|\d)\b))(?: (?:two|three|four|five|\d))?\s+(?=\S)/i;

/** "Glue" for a "Lash glue", but no "ski" for a "Ski jacket". */
function endsAName(words: string, facts: Facts): boolean {
  const last = (name: string) => nameKey(name).split(" ").at(-1);
  const { name } = whoseIs(words, facts);
  return thingsCalled(name, facts.things, undefined).some(
    (item) => last(item.name) === last(name),
  );
}

/**
 * "Swimsuit and glue" are two where each of them is on the list. The words
 * for things alone don't tell: hers may be called "Lash glue".
 */
function partedByList(piece: string, facts: Facts): string[] {
  const parts = piece.split(/\s+(?:and|&)\s+/i);
  const areTwo =
    parts.length > 1 &&
    !endsAName(piece, facts) &&
    parts.every((part) => endsAName(part, facts));
  return areTwo ? parts : [piece];
}

/** Each thing in "my boots, two hats and Sam's jacket". */
export function named(things: string, facts: Facts): Named[] {
  return withCommas(things)
    .replace(ONE_MORE, ", ")
    .split(/[,;\n]+/)
    .flatMap((piece) => partedByList(piece, facts))
    .flatMap((piece): Named[] => {
      const all = piece.trim().match(EVERY)?.[0];
      if (all) {
        const mine = /\b(?:my|our)\b/i.exec(all)?.[0] ?? "the";
        const rest = `${mine} ${piece.trim().slice(all.length)}`;
        return named(rest, facts).map((one) => ({ ...one, isEvery: true }));
      }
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

/** What is on the list by that name. "Sweaters" are each sweater there. */
function onList(thing: Named, facts: Facts): PackingItem[] {
  const owner = ownerOf(thing, facts);
  const found = thingsCalled(thing.name, facts.things, owner);
  if (found.length > 0) return found;
  const one = nameKey(thing.name);
  const several = thingsCalled(one, thingsLike(one, facts.things), owner);
  // Where there is only one, it may not be what "the sweaters" says.
  return several.length > 1 || thing.isEvery ? several : [];
}

/** Every thing on the list that "my boots and hat" means. */
export function meantThings(what: string, facts: Facts) {
  const found = named(what, facts).map((thing) => ({
    thing,
    items: onList(thing, facts),
  }));
  return { found, items: found.flatMap(({ items }) => items) };
}

/** Which of several is meant is asked, with all of them as an answer too. */
function whichOf(
  { said, isEvery }: Named,
  items: PackingItem[],
  as: (items: PackingItem[]) => Step,
): Heard {
  const same = new Set(items.map(({ name }) => nameKey(name))).size === 1;
  if (items.length === 1 || same || items.length > MOST) {
    return { said, may: [as(items)] };
  }
  const each = items.map((item) => as([item]));
  // "All the sweaters" is still asked: "but not the green one" may get lost.
  return { said, may: isEvery ? [as(items), ...each] : [...each, as(items)] };
}

const noSuchBag = (name: string) =>
  `This trip has no bag called “${name.trim()}” yet.`;

/**
 * "Put everything else in the suitcase" is what has no bag yet: the purse she
 * filled a minute ago stays as it is. Only where all of it has a bag,
 * "everything" is all of it.
 */
function allInto(bag: BagNamed, items: PackingItem[], { isRest }: AllOfIt) {
  const elsewhere = items.filter(({ bag_id }) => bag_id !== bag.id);
  const loose = elsewhere.filter(({ bag_id }) => bag_id === null);
  if (loose.length > 0) return loose;
  if (elsewhere.length === 0) {
    return `All of it is in ${bag.name} already.`;
  }
  return isRest ? "Everything is in a bag already." : elsewhere;
}

/** "I put everything in the tote", and not that what is in there is packed. */
const PUTS_IN = /\b(?:put|threw|stuck|tossed|into)\b/i;

/** Of a bag that holds something, only that is packed, and not the purse. */
function allPacked(
  bag: BagNamed | null,
  items: PackingItem[],
  { isRest, isBag }: AllOfIt,
  said: string,
  { things }: Facts,
) {
  const open = items.filter(isToPack);
  if (!bag) return open.length > 0 ? open : "Everything is packed already.";
  const isInside = ({ bag_id }: PackingItem) => bag_id === bag.id;
  const inside = open.filter(isInside);
  const loose = open.filter(({ bag_id }) => bag_id === null);
  if (isRest || PUTS_IN.test(said) || !things.some(isInside)) {
    if (isBag) return `Nothing on your packing list is in ${bag.name} yet.`;
    inside.push(...loose);
  }
  return inside.length > 0 ? inside : `All of ${bag.name} is packed already.`;
}

/** The things that "everything", "the rest" or "all in the tote" may mean. */
function allMeant(
  all: AllOfIt,
  bag: BagNamed | null,
  said: string,
  facts: Facts,
) {
  const but = all.but ? named(all.but, facts) : [];
  const apart = apartFrom(
    but.map(({ name }) => name),
    facts,
  );
  const beside = namedBeside(
    { said, beside: facts.soFar?.beside ?? [] },
    all,
    facts,
  );
  const owner = facts.me ?? facts.who;
  const items = facts.things.filter(
    (item) =>
      !apart.ids.has(item.id) &&
      !beside.items.includes(item) &&
      // In that bag, whoever it belongs to.
      (owner === null ||
        item.person_id === owner ||
        // The shampoo they share goes into the suitcase as well.
        (bag !== null && (item.person_id === null || item.bag_id === bag.id))),
  );
  const fresh = but.filter(({ name }) => apart.fresh.includes(name));
  const [first = beside.unclear] = apart.unclear;
  const unclear = all.but && but.length === 0 ? all.but : first;
  // "The rest" says by itself that the others are no part of it.
  const isByName = ({ name }: PackingItem) =>
    but.some((one) => nameKey(name).includes(nameKey(one.name)));
  // Those she named come first: of many, only the first two are shown.
  const without = facts.things
    .filter(
      (item) =>
        apart.ids.has(item.id) || (!all.isRest && beside.items.includes(item)),
    )
    .sort((one, other) => Number(isByName(other)) - Number(isByName(one)));
  const isTheirs = ({ person_id }: PackingItem, whose = owner) =>
    whose === null || person_id === null || person_id === whose;
  const leftOut = but.flatMap(({ name, owner: whose }) => {
    const { ids } = apartFrom([name], facts);
    return facts.things.filter(
      (item) => ids.has(item.id) && isTheirs(item, whose),
    );
  });
  // Ticked before, and now she says that it isn't in there.
  const wrong = [
    ...new Set([...leftOut, ...beside.out.filter((item) => isTheirs(item))]),
  ].filter(
    ({ packed, bag_id }) =>
      packed && (!bag || bag_id === null || bag_id === bag.id),
  );
  return {
    items,
    ...(without.length > 0 && { without }),
    fresh,
    unclear,
    wrong,
  };
}

/** Everything at once, without what she leaves out. */
function allAtOnce(
  all: AllOfIt,
  isPacked: boolean,
  said: string,
  facts: Facts,
): Worked {
  const bag = bagCalled(all.bag, facts.bags);
  if (all.bag && !bag) return why(noSuchBag(all.bag));
  if (!bag && !isPacked) return why(NOT_IN_YET);
  const { items, without, fresh, unclear, wrong } = allMeant(
    all,
    bag,
    said,
    facts,
  );
  if (unclear) return why(staysOut(unclear));
  const found =
    bag && !isPacked
      ? allInto(bag, items, all)
      : allPacked(bag, items, all, said, facts);
  const off: Heard[] =
    isPacked && wrong.length > 0
      ? [{ said, may: [{ ...untick(wrong), isLeftOut: true }] }]
      : [];
  if (typeof found === "string") {
    if (off.length > 0) return { rows: off };
    return soAlready(
      without ? found.replace(/^Everything /, "$&else ") : found,
    );
  }
  const these = { items: found, ...(without && { without }) };
  const step: Step =
    bag && !isPacked
      ? { do: "place", ...these, bag }
      : { do: "tick", ...these, isPacked: true, ...(bag && { bag }) };
  // "Everything except my charger", and no charger is on the list: it is now.
  const missing = fresh.map(
    (thing): Heard => ({ said: thing.said, may: [toPack(thing, facts)] }),
  );
  return { rows: [{ said, may: [step] }, ...off, ...missing] };
}

const untick = (items: PackingItem[]) =>
  ({ do: "tick", items, isPacked: false }) as const;

const staysOut = (words: string) =>
  `“${words}” isn’t on your packing list, so it isn’t clear what stays out. Say it by its name there.`;

/** "Pack everything" may be done or still to do, and that isn't guessed. */
const NOT_IN_YET =
  "Once it’s in, say “everything is packed”, and “except” for what isn’t.";

const UNCLEAR =
  "It isn’t clear what stays out. Say it as “everything except” and its name.";

export const pack: Way<"pack"> = (
  { things, bag: into, isPacked = false },
  said,
  facts,
  before,
) => {
  const { bags } = facts;
  const inBag = bagCalled(into, bags);
  const noBag = !inBag && into?.trim();
  const all =
    (isPacked && bagItself(things, into, facts)) || allOfIt(things, into);
  if (all) return allAtOnce(all, isPacked, said, facts);
  const [first, others] = andAllOfIt(things) ?? [];
  if (first && others) {
    const of = { do: "pack", isPacked, ...(into && { bag: into }) } as const;
    const beside = [
      ...(facts.soFar?.beside ?? []),
      { words: first, isRead: true },
    ];
    const soFar = { told: [], plan: null, ...facts.soFar, beside };
    // "And everything" after the boots is everything else.
    const both = [
      pack({ ...of, things: first }, first, facts, before),
      pack(
        { ...of, things: "everything else" },
        "everything else",
        { ...facts, soFar },
        [],
      ),
    ];
    const rows = both.flatMap((one) => ("rows" in one ? one.rows : []));
    return rows.length > 0 ? { rows } : both[1];
  }
  if (isAllUnclear(things)) return why(UNCLEAR);
  const isAsWell = facts.soFar?.hasAll && (isPacked || into);
  if (isAsWell && isTakenOut(things, said)) return asItIs;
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
    const found = onList(thing, facts);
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
        // A shampoo they share is on the list as well.
        const [is] = [...same, ...named.filter((one) => !one.person_id)];
        if (is) there.push(is.name);
        // "All the sweaters" are the ones that are on it.
        else if (thing.isEvery && found[0]) there.push(found[0].name);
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
        if (elsewhere.length > 1) like.push(place(elsewhere));
        rows.push({ said: thing.said, may: [...like, make()] });
      } else if (elsewhere.length > 0) {
        rows.push(whichOf(thing, elsewhere, place));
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
    else if (open.length > 0) rows.push(whichOf(thing, open, tick));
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
const OUT_OF = /\b(?:out|off) of (?:my|the|our) ([^.,;!?]+)/i;
const NOT_THIS = /^(?!.*\bpack).*\bnot (?:the|my|our|that|those) \w/i;
const TAKES_OUT = /\b(?:tak(?:e|ing)|took|get|pull) .+ (?:out|off)\b/i;

export const unpack: Way<"unpack"> = ({ things }, said, facts) => {
  const [, from] = said.match(OUT_OF) ?? [];
  const all = bagItself(things, undefined, facts) ?? allOfIt(things, from);
  if (all) {
    const bag = bagCalled(all.bag, facts.bags);
    if (all.bag && !bag) return why(noSuchBag(all.bag));
    const { items, without, unclear } = allMeant(all, bag, said, facts);
    if (unclear) return why(staysOut(unclear));
    const packed = items.filter(
      (item) => item.packed && (!bag || item.bag_id === bag.id),
    );
    return packed.length > 0
      ? row(said, {
          do: "tick",
          items: packed,
          isPacked: false,
          ...(without && { without }),
        })
      : soAlready(
          bag
            ? `Nothing in ${bag.name} is packed yet.`
            : "Nothing is packed yet.",
        );
  }
  const { found, items } = meantThings(things, facts);
  // "Not packed yet" is still to pack, so what isn't on the list belongs there.
  const staysOnList =
    isForLater(said) || !(TAKES_OUT.test(said) || NOT_THIS.test(said));
  const isTicked = items.some((item) => item.packed);
  if (facts.soFar?.hasAll && STAYS_OUT.test(said) && items.length > 0) {
    if (!isTicked) return asItIs;
  }
  const rows = found.flatMap(({ thing, items: some }): Heard[] => {
    const packed = some.filter((item) => item.packed);
    if (packed.length > 0) return [whichOf(thing, packed, untick)];
    return some.length === 0 && staysOnList && isKnownThing(thing.name)
      ? [{ said: thing.said, may: [toPack(thing, facts)] }]
      : [];
  });
  if (rows.length > 0) return { rows };
  if (items.length === 0) return notListed(things);
  // Out of a bag it was never in: off the list, then. So is "no, not the wig".
  return staysOnList
    ? soAlready(`On your list, not packed yet: ${listed(items)}.`)
    : row(said, { do: "leave", items });
};

const listed = (items: PackingItem[]) =>
  [...new Set(items.map(({ name }) => name))].join(", ");

/** One more on the list, still to pack. */
function toPack(thing: Named, facts: Facts): Step {
  const who = ownerOf(thing, facts) ?? null;
  const { name, quantity } = thing;
  const bag = guessBag(name, null, facts.bags, who);
  return {
    do: "pack",
    name,
    quantity,
    who,
    bag,
    isPacked: false,
    isGot: false,
  };
}

const notListed = (what: string) =>
  why(
    `Nothing on your packing list is called “${what.replace(/^(?:the|my|our)\s+/i, "")}”.`,
  );

/** "Everything in the suitcase, but leave the scarf out." */
export const AS_IT_IS = "Left as it is.";
export const asItIs = soAlready(AS_IT_IS);

export const leave: Way<"leave"> = (meaning, said, facts, before) => {
  // "Not taking the scarf or the gloves" is both of them.
  const things = meaning.things
    .replace(/\s+(?:or|nor)\s+/gi, " and ")
    .replace(/,? though$/i, "");
  const { found, items } = meantThings(things, facts);
  if (items.length === 0) {
    const gone = named(things, facts).flatMap(({ name }) =>
      thingsCalled(name, facts.gone, undefined),
    );
    return gone.length > 0
      ? soAlready("Staying at home already.")
      : notListed(things);
  }
  // Beside "everything", what is left out isn't in there, and still comes along.
  if (facts.soFar?.hasAll && STAYS_OUT.test(said)) {
    return unpack({ do: "unpack", things }, said, facts, before);
  }
  const rows = found.flatMap(({ thing, items: some }) =>
    some.length > 0
      ? whichOf(thing, some, (these) => ({ do: "leave", items: these }))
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
