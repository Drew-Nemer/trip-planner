/** What she says of a piece of clothing: that it looks different, or is another. */
import { styledAs } from "@/features/outfits/croquis/restyle";
import { slotByName, slotFor } from "@/features/outfits/garments";
import { isLocked } from "@/features/outfits/looks";
import { isWorn } from "@/features/outfits/wearable";
import { guessCategory } from "@/features/packing/categories";
import type { PackingItem } from "@/lib/database.types";
import { thingsCalled, wordsOf } from "./called";
import {
  type Facts,
  IT,
  MOST,
  row,
  soAlready,
  type Way,
  type Worked,
  why,
} from "./facts";
import { amountsOf, countIn, countOf } from "./how-many";
import type { Dressing, Heard, Step } from "./steps";
import { inFull, LOCKED, wear, wearerOf } from "./told-looks";
import { named } from "./told-things";

type Restyling = Extract<Step, { do: "restyle" }>;

function restyledAs(
  item: PackingItem,
  now: Pick<PackingItem, "name" | "look">,
  as: string,
): Restyling | null {
  const next = styledAs({ ...now, slot: slotFor(item) }, as);
  return next && { do: "restyle", item, ...next };
}

/** Which of the clothes on the list are meant, whoever's they are. */
function clothesCalled(what: string, facts: Facts): PackingItem[] {
  const closet = facts.things.filter(isWorn);
  const [thing] = named(what, facts);
  if (!thing) return [];
  const owner = thing.owner === undefined ? wearerOf(undefined, facts) : null;
  return thingsCalled(thing.name, closet, thing.owner ?? owner);
}

/** "I'm wearing a dress. Make it red": it is new, so it is called that. */
function madeAs(last: Dressing, as: string): Dressing | null {
  const [name, ...others] = last.made;
  if (!name || others.length + last.on.length > 0) return null;
  const slot = slotFor({ name, category: guessCategory(name) });
  const next = styledAs({ name, slot, look: null }, as);
  return next && !next.look ? { ...last, made: [next.name] } : null;
}

export const restyle: Way<"restyle"> = ({ what, as }, said, facts, before) => {
  const last = before.at(-1)?.may[0];
  if (IT.test(what) && last?.do === "restyle") {
    // Red, and then long as well: both together.
    const next = restyledAs(last.item, last, as);
    return next
      ? {
          rows: [{ said: before.at(-1)?.said ?? said, may: [next] }],
          isInstead: true,
        }
      : why("");
  }
  const made = IT.test(what) && last?.do === "wear" && madeAs(last, as);
  if (made && before.at(-1)?.may.length === 1) {
    return { rows: [{ said, may: [made] }], isInstead: true };
  }
  const items = !IT.test(what)
    ? clothesCalled(what, facts)
    : last?.do === "wear" && last.on.length === 1
      ? last.on
      : [];
  const [first] = items;
  if (!first) {
    return why(
      IT.test(what)
        ? ""
        : `Nothing to wear on your list is called “${what.replace(/^(?:the|my|our)\s+/i, "")}”.`,
    );
  }
  // The AI says "three sweaters" where she said "three".
  const count = countIn(as) ?? countOf(as, first.name);
  const amounts = count ? amountsOf(what, facts, () => count) : [];
  if (amounts.length > 0) return row(said, ...amounts.slice(0, MOST));
  if (count) return soAlready("As many as that already.");
  const steps = items.flatMap((item) => restyledAs(item, item, as) ?? []);
  const isHeld = ({ item }: Restyling) =>
    facts.looks.some(
      (view) => isLocked(view) && view.pieces.some(({ id }) => id === item.id),
    );
  const may = steps.filter((step) => !isHeld(step)).slice(0, MOST);
  if (may.length > 0) return row(said, ...may);
  return why(
    steps.length > 0
      ? LOCKED
      : `${first.name} can’t be drawn as “${as.replace(/^(?:an?|the)\s+/i, "")}”.`,
  );
};

/**
 * "Change the black dress to the red one": another piece instead, or the same
 * piece in red. Null when it is not about clothes at all.
 */
export function changeLook(
  what: string,
  to: string,
  said: string,
  facts: Facts,
  before: Heard[],
): Worked | null {
  const isIt = IT.test(what);
  if (!isIt && clothesCalled(what, facts).length === 0) return null;
  const [, as = to, plan] =
    to.match(/^(.+?)\s+(?:for|at|on)\s+(?:the |our |my )?(.+)$/i) ?? [];
  const look = restyle({ do: "restyle", what, as }, said, facts, before);
  // "The uggs" say what they are only on her own list.
  const [last = ""] = wordsOf(as).slice(-1);
  const isHers = clothesCalled(as, facts).some(({ name }) =>
    wordsOf(name).includes(last),
  );
  if (isIt || !(isHers || slotByName(inFull(as, what)))) return look;
  const swap = wear(
    { do: "wear", things: as, off: what, ...(plan && { plan }) },
    said,
    facts,
    before,
  );
  if (!("rows" in swap)) return look;
  const isThere = swap.rows.some(({ may }) =>
    may.some((step) => step.do === "wear" && step.on.length > 0),
  );
  if (isThere || !("rows" in look)) return swap;
  const both = [...look.rows, ...swap.rows].flatMap(({ may }) => may);
  return row(said, ...both.slice(0, MOST));
}
