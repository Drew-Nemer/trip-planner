/** What she says of looks: what is worn to what, and what comes off. */
import { readDay } from "@/features/add-plan/day-in-line";
import {
  type LooseTime,
  looseTimeStart,
} from "@/features/itinerary/loose-time";
import { readChanges } from "@/features/outfits/croquis/details";
import { slotByName, slotFor } from "@/features/outfits/garments";
import { isLocked } from "@/features/outfits/looks";
import { partOf, placeInDay } from "@/features/outfits/place";
import type { OutfitView } from "@/features/outfits/queries";
import { apart } from "@/features/outfits/sets";
import { takenOffBy } from "@/features/outfits/together";
import { isWorn } from "@/features/outfits/wearable";
import { guessCategory } from "@/features/packing/categories";
import { findThings } from "@/features/packing/typing";
import { nameKey } from "@/features/packing/words";
import type { Activity, PackingItem } from "@/lib/database.types";
import { plansMeant, thingsCalled, wordsOf } from "./called";
import { type Facts, IT, MOST, soAlready, type Way, why } from "./facts";
import type { Meant } from "./meant";
import { plainTimes } from "./spoken";
import {
  type Dressing,
  type Heard,
  isSameLook,
  type LookFor,
  type PlanToAdd,
} from "./steps";
import { named, pack } from "./told-things";

/** A piece she has, or the name of one that isn't on her list. */
type Piece = PackingItem | string;
/** A look that may be meant, or a new one for what it says. */
type Target = {
  view: OutfitView | null;
  for: LookFor | null;
  /** What was told of it so far, which more is added to. */
  so?: Dressing;
};

/** A packed one locks itself again, so it is said where the lock is. */
export const LOCKED =
  "That outfit is locked. Open its lock, then say it there.";

/** What the look has on: the choice picked for the day, else its first. */
function shownIn(view: OutfitView): {
  choice: number | null;
  on: PackingItem[];
} {
  if (view.choice_count === 1) return { choice: null, on: view.looks[0] ?? [] };
  const picked = view.chosen_choice ?? 1;
  const choice = picked <= view.choice_count ? picked : 1;
  return { choice, on: view.looks[choice - 1] ?? [] };
}

const lastWord = (name: string) => name.trim().split(/\s+/).at(-1) ?? "";

/** "One of the sweaters", up to what is said next. */
const ONE_OF =
  /\bone of (?:the|my|our|her|his|their) (.+?)(?=$|,| (?:and|with|over|under|instead)\b)/gi;
/** These are one thing, and end in an "s" all the same. */
const PAIRS =
  /(?:jeans|pants|leggings|tights|shorts|trousers|boots|shoes|heels|socks|gloves|mittens|earrings|sneakers|sandals|slippers|glasses|goggles|pajamas)$/i;

/** "The red one" next to "the black dress" is a red dress. */
export const inFull = (name: string, other: string | undefined) => {
  // "One of the sweaters" is a sweater, and which of them is asked.
  const own = name.replace(ONE_OF, (_, several: string) =>
    PAIRS.test(several) ? several : nameKey(several),
  );
  return other ? own.replace(/\bones?\b/gi, lastWord(other)) : own;
};

/** "The black dress with tights" is two pieces, "with pockets" is one. */
const inPieces = (things: string) =>
  things.replace(
    /\s+(?:with|over|under)\s+(?=((?:[^\s,]+\s?){1,4}))/gi,
    (joint, next: string) => (slotByName(next) ? ", " : joint),
  );

const HER_OWN = /^(?:hair|make-?up|nails|lips|eyes|smile)\b/i;
const isPiece = (name: string) =>
  !HER_OWN.test(name) || isWorn({ name, category: guessCategory(name) });

/** Whose looks these are, or undefined when nobody is called that. */
export function wearerOf(
  whom: string | undefined,
  { people, me, who, looks }: Facts,
): string | null | undefined {
  if (whom) {
    const key = nameKey(whom);
    return people.find(({ name }) => nameKey(name.split(" ")[0]) === key)?.id;
  }
  const known = [me, who].find((one) => people.some(({ id }) => id === one));
  const dressed = looks.find(({ person_id }) => person_id)?.person_id;
  return known ?? dressed ?? people[0]?.id ?? null;
}

/** A small letter after the name, as "Sam Edelman heels" are nobody's name. */
const SOMEONE =
  /(?:^|,\s*(?:and\s+)?|\s+and\s+)(\p{L}+)\s+(?:(?:in|wears)\s+)?(?=\p{Ll})/gu;

/** "The black dress, and Sam the blue suit": each of them has a look. */
export function byWearer(told: Meant, { people }: Facts): Meant[] {
  const [worn, ...others] = told.may;
  if (worn?.do !== "wear" || !worn.things || others.length > 0) return [told];
  const { things, ...rest } = worn;
  const names = new Set(people.map(({ name }) => nameKey(name.split(" ")[0])));
  const starts = [...things.matchAll(SOMEONE)].filter(([, name]) =>
    names.has(nameKey(name)),
  );
  if (starts.length === 0) return [told];
  const own = things.slice(0, starts[0].index);
  const theirs = starts.map((start, at) => ({
    said: things.slice(start.index, starts[at + 1]?.index),
    things: things.slice(start.index + start[0].length, starts[at + 1]?.index),
    whom: start[1],
  }));
  return [
    ...(own ? [{ ...told, may: [{ ...worn, things: own }] }] : []),
    ...theirs.map(({ said, ...one }) => ({
      said: own ? said.replace(/^(?:,|\s|and\s)+/, "") : told.said,
      may: [{ ...rest, ...one }],
    })),
  ];
}

/** What a name may mean among her clothes, and it may be a new piece. */
function mayBe(name: string, closet: PackingItem[], who: string | null) {
  const slot = slotByName(name);
  const found = thingsCalled(name, closet, who).filter(
    (item) => !slot || slotFor(item) === slot,
  );
  const same = found.find((item) => nameKey(item.name) === nameKey(name));
  if (same) return [same];
  if (found.length === 1) return found;
  if (found.length > 1) return [...found.slice(0, MOST - 1), name];
  // "Black leather boots" may well be the Black boots.
  const words = new Set(wordsOf(name));
  const like = closet.filter((item) =>
    wordsOf(item.name).every((word) => words.has(word)),
  );
  return [...like.slice(0, MOST - 1), name];
}

/** Every piece that was named, with what each may be. */
function piecesIn(
  things: string,
  who: string | null,
  facts: Facts,
): { said: string; may: Piece[] }[] {
  const closet = facts.things.filter(
    (item) =>
      isWorn(item) && (item.person_id === who || item.person_id === null),
  );
  const said = inPieces(things).replace(
    /(^|,\s*|\band\s+)(?:his|her|their)\s+/gi,
    "$1",
  );
  return named(said, facts)
    .filter(({ name }) => isPiece(name))
    .flatMap(({ said, name }) => {
      const may: Piece[] = mayBe(name, closet, who);
      const pieces = may[0] === name ? apart(name) : [];
      // A new suit is a jacket and trousers, and she may have one of them.
      return pieces.length > 1
        ? pieces.map((one) => ({
            said: one,
            may: mayBe(one, closet, who).slice(0, 1),
          }))
        : [{ said, may }];
    });
}

/** A plan that was only just told, to be found by its name like the others. */
const asPlan = ({ draft, near }: PlanToAdd, at: number) =>
  ({
    id: `told:${at}`,
    title: draft.title,
    day: draft.day ?? near,
    start_time: null,
    place_at: null,
    location: null,
    status: draft.status,
    category: draft.category,
    travel_mode: draft.travelMode,
  }) as Activity;

/** The looks a plan has already, or a new one for it. */
function forPlan(plan: Activity | PlanToAdd, looks: OutfitView[]): Target[] {
  if ("do" in plan) return [{ view: null, for: { told: plan } }];
  const there = looks.filter(({ plans }) =>
    plans.some(({ id }) => id === plan.id),
  );
  return there.length > 0
    ? there.map((view) => ({ view, for: { plan } }))
    : [{ view: null, for: { plan } }];
}

/** A look on its own: for the plan it is worn to, or its place in a day. */
function onto(view: OutfitView): Target {
  const [plan] = view.plans;
  if (plan) return { view, for: { plan } };
  const { day } = view;
  return { view, for: day ? { day, place: placeInDay(view) } : null };
}

const PART_OF: { [meal: string]: LooseTime | undefined } = {
  breakfast: "morning",
  brunch: "morning",
  lunch: "lunch",
  dinner: "evening",
};

/** The looks "dinner", "Friday" or "Saturday night" may mean, or why none. */
export function targetsFor(
  what: string,
  looks: OutfitView[],
  { plans, around, soFar }: Facts,
): Target[] | string {
  const said = what
    .replace(/\b(?:look|outfit)\b/gi, "")
    .replace(/(day|tonight|tomorrow)['’]s\b/gi, "$1")
    .trim();
  const { rest, day, part, outside } = readDay(plainTimes(said), around);
  if (outside) return `${outside} isn’t on this trip.`;
  if (day && wordsOf(rest).length === 0) {
    const place = looseTimeStart(part ?? "morning");
    const there = looks.filter((view) => {
      const plan = view.plans.find((one) => one.day === day);
      if (!plan && (view.plans.length > 0 || view.day !== day)) return false;
      return !part || partOf(placeInDay(view, plan)) === partOf(place);
    });
    if (there.length > 0) return there.map(onto);
    return [{ view: null, for: { day, place } }];
  }
  const told = new Map(
    (soFar?.told ?? []).map((one, at) => [asPlan(one, at), one]),
  );
  const found = plansMeant(said, [...told.keys(), ...plans], around);
  if (found.length > 0) {
    // "Jazz night", told a moment ago, is not the jazz bar on the plan.
    const name = nameKey(said.replace(/^(?:the|my|our)\s+/i, ""));
    const just = found.filter(
      (plan) => told.has(plan) && nameKey(plan.title) === name,
    );
    return (just.length === 1 ? just : found).flatMap((plan) =>
      forPlan(told.get(plan) ?? plan, looks),
    );
  }
  const called = findThings(looks, said).map(onto);
  if (called.length > 0) return called;
  // Breakfast that is no plan is a part of that day, and is dressed for so.
  const meal = PART_OF[nameKey(rest)];
  if (day && meal) {
    return [{ view: null, for: { day, place: looseTimeStart(meal) } }];
  }
  return `Nothing on your plan is called “${said.replace(/^(?:the|my|our)\s+/i, "")}”.`;
}

const isDressed = (pieces: Piece[]) => {
  const slots = new Set(
    pieces.map((piece) =>
      typeof piece === "string" ? slotByName(piece) : slotFor(piece),
    ),
  );
  return slots.has("dress") || (slots.has("top") && slots.has("bottom"));
};

const asWorn = (piece: Piece) =>
  typeof piece === "string"
    ? {
        name: piece,
        slot: slotFor({ name: piece, category: guessCategory(piece) }),
      }
    : {
        name: piece.name,
        slot: slotFor(piece),
        look: readChanges(piece.look),
      };

const isSame = (one: Piece, other: Piece) =>
  typeof one === "string" || typeof other === "string"
    ? one === other
    : one.id === other.id;
const isListed = (piece: Piece): piece is PackingItem =>
  typeof piece !== "string";
const isNew = (piece: Piece): piece is string => typeof piece === "string";

/** What she has on as far as it was told, and what of it is the look's own. */
export function wearingIn({ view, so }: Target): {
  own: PackingItem[];
  on: Piece[];
} {
  const own = view ? shownIn(view).on : [];
  if (!so) return { own, on: own };
  const left = own.filter((item) => !so.off.some(({ id }) => id === item.id));
  return { own, on: [...left, ...so.on, ...so.made] };
}

/** These pieces on one look, or in words why not. Null: it is so already. */
function dress(
  target: Target,
  pieces: Piece[],
  off: string | undefined,
  who: string | null,
): Dressing | string | null {
  const { view, so } = target;
  const { own, on: wearing } = wearingIn(target);
  const fresh = pieces.filter(
    (piece) => !wearing.some((one) => isSame(one, piece)),
  );
  const worn = wearing.map((piece) => ({ ...asWorn(piece), piece }));
  const away = [
    ...(off ? calledIn(off, worn) : []),
    ...takenOffBy(fresh.map(asWorn), worn),
  ].map(({ piece }) => piece);
  const gone = wearing.filter(
    (piece) =>
      away.includes(piece) && !pieces.some((one) => isSame(one, piece)),
  );
  if (pieces.length === 0 && gone.length === 0) {
    return `“${off}” isn’t in that outfit.`;
  }
  if (fresh.length === 0 && gone.length === 0) return null;
  if (view && isLocked(view)) return LOCKED;
  const before = so ? [...so.on, ...so.made] : [];
  const on = [...before.filter((piece) => !gone.includes(piece)), ...fresh];
  return {
    do: "wear",
    look: view && {
      id: view.id,
      name: view.name,
      choice: shownIn(view).choice,
    },
    for: target.for,
    who: view ? view.person_id : who,
    on: on.filter(isListed),
    made: on.filter(isNew),
    off: own.filter(
      (item) => gone.includes(item) || so?.off.some(({ id }) => id === item.id),
    ),
  };
}

/** "The scarf and gloves" among what is on. */
const calledIn = <Some extends { name: string }>(off: string, on: Some[]) =>
  inPieces(off)
    .split(/\s*,\s*|\s+and\s+/i)
    .flatMap((name) =>
      findThings(on, name.replace(/^(?:the|my|her|an?)\s+/i, "")),
    );

/** Whether a piece is in a look as it is now. */
export const isInALook =
  ({ looks }: Pick<Facts, "looks">) =>
  (piece: string) =>
    looks.some((view) => calledIn(piece, shownIn(view).on).length > 0);

/** Which look is meant when she names no plan: the last one spoken of. */
function lastSpokenOf(
  off: string | undefined,
  who: string | null,
  looks: OutfitView[],
  { soFar }: Facts,
  before: Heard[],
): Target[] {
  const last = before.at(-1)?.may[0];
  if (last?.do === "wear") {
    const { for: to } = last;
    if (last.who === who) {
      return (before.at(-1)?.may ?? []).flatMap((so) => {
        if (so.do !== "wear") return [];
        const view = looks.find(({ id }) => id === so.look?.id) ?? null;
        return [{ view, for: so.for, so }];
      });
    }
    // "And Sam the blue suit", to the same dinner.
    if (to && "plan" in to) return forPlan(to.plan, looks);
    if (to) return [{ view: null, for: to }];
  }
  if (off) {
    const wearing = looks.filter(
      (view) => calledIn(off, shownIn(view).on).length > 0,
    );
    if (wearing.length > 0) return wearing.map(onto);
  }
  return soFar?.plan ? forPlan(soFar.plan, looks) : [];
}

/** More for the look of the row before goes into that row. */
function goingOn(found: Target[], who: string | null, before: Heard[]) {
  const [so, ...others] = before.at(-1)?.may ?? [];
  const [target, ...more] = found;
  if (so?.do !== "wear" || others.length > 0) return found;
  if (!target || more.length > 0) return found;
  const { view: look, for: to } = target;
  return isSameLook(so, { look, for: to, who: look ? look.person_id : who })
    ? [{ ...target, so }]
    : found;
}

const isStep = (one: Dressing | string | null): one is Dressing =>
  one !== null && typeof one !== "string";

export const wear: Way<"wear"> = (
  { things = "", off: gone, plan, whom },
  said,
  facts,
  before,
) => {
  const who = wearerOf(whom, facts);
  if (who === undefined) return why(`Nobody on this trip is called ${whom}.`);
  const off = gone && inFull(gone, things);
  // "The black dress on Friday and the red one on Saturday."
  const last = before.at(-1)?.may[0];
  const other =
    gone ?? (last?.do === "wear" ? (last.on[0]?.name ?? last.made[0]) : "");
  const pieces = piecesIn(inFull(things, other), who, facts);
  if (pieces.length === 0 && !off) {
    return why("Say what goes on, such as “black dress and heels”.");
  }
  const looks = facts.looks.filter(
    ({ person_id }) => person_id === who || person_id === null,
  );
  const meant =
    plan && !IT.test(plan)
      ? targetsFor(plan, looks, facts)
      : lastSpokenOf(off, who, looks, facts, before);
  if (typeof meant === "string") {
    // "Boots for the hike", and there is no hike yet: they come along anyway.
    const along =
      things && !off ? pack({ do: "pack", things }, said, facts, []) : null;
    return along && "rows" in along ? along : why(meant);
  }
  const found = goingOn(meant, who, before);
  if (found.length === 0) {
    if (pieces.length === 0) return why("No outfit has that in it.");
    return why("Say what it is for, such as “to dinner on Friday”.");
  }
  // Dressed from scratch, where something is on already: that, or a second.
  const [first] = found;
  const known = pieces.map(({ may }) => may[0]);
  const isSo = found.length === 1 && dress(first, known, off, who) === null;
  const isAnother =
    first.for !== null &&
    !first.so &&
    !off &&
    !isSo &&
    found.every(({ view }) => view && shownIn(view).on.length > 0) &&
    isDressed(known);
  const targets = isAnother ? [...found, { ...first, view: null }] : found;

  // "Boots" are the ones that look has already, if it has any.
  const worn = targets.length === 1 && !off ? wearingIn(first).on : [];
  for (const piece of pieces) {
    const known = piece.may.find((one) => worn.some((on) => isSame(on, one)));
    if (known) piece.may = [known];
  }

  // Which boots is asked in the same row. A second such piece gets a row of
  // its own, unless it is still open which look all of it is for.
  const open = pieces.filter(({ may }) => may.length > 1);
  const [asked] = open;
  const later = targets.length === 1 ? open.slice(1) : [];
  const steps = targets.flatMap((target) =>
    (asked?.may ?? [null]).map((one) =>
      dress(
        target,
        pieces
          .filter((piece) => !later.includes(piece))
          .map((piece) => (piece === asked && one ? one : piece.may[0])),
        off,
        who,
      ),
    ),
  );
  const may = steps.filter(isStep).slice(0, MOST);
  const rows: Heard[] = [
    ...(may.length > 0
      ? [{ said: (first.so && before.at(-1)?.said) ?? said, may }]
      : []),
    ...later.map((piece) => ({
      said: piece.said,
      may: piece.may
        .map((one) => dress({ ...first, so: undefined }, [one], undefined, who))
        .filter(isStep),
    })),
  ].filter((one) => one.may.length > 0);
  if (rows.length > 0) {
    return { rows, ...(first.so && { isInstead: true as const }) };
  }
  if (steps.includes(null)) return soAlready("In that outfit already.");
  const not = steps.find((one) => typeof one === "string") ?? "";
  const locked = targets.find(({ view }) => view && isLocked(view))?.view;
  return not === LOCKED && locked ? { why: not, locked: locked.id } : why(not);
};
