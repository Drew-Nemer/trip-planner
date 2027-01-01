"use client";

import {
  type RefObject,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { flushSync } from "react-dom";
import { closeOnBack } from "@/components/back-closes";
import { flyIntoBag } from "@/components/kit/motion";
import { saved } from "@/components/save-failed";
import {
  backInLine,
  useGoOn,
  useKeptLine,
  useSending,
} from "@/components/use-kept";
import { SLOW_MS, useLasting } from "@/components/use-lasting";
import { EACH_PERSON } from "@/features/spaces/by-person";
import type { Bag, PackingItem, Person } from "@/lib/database.types";
import {
  addThings,
  removeItems,
  restoreItems,
  setAmounts,
  setComing,
} from "../actions";
import type { BagOnTrip } from "../bags";
import { lastThing } from "../last-thing";
import { droppedOf, placeOf } from "../leg";
import { parseQuickAdd, type QuickItem } from "../quick-add";
import { usePacking } from "../selection";
import { ENOUGH, findThings, nameThings, readTyped } from "../typing";
import { keepPerson, usualPerson } from "../usual-person";
import { nameKey, suggestPacking } from "../words";
import { useRoom } from "./view-state";
import { byPlace, guessBag, staysIn, toSave } from "./where";

/** What marks the picture that flies into the bag: see `flyIntoBag`. */
export const TYPED = "typed";
const NO_BAG = "none";
const never = () => () => {};

/** Several things as they would be typed, for whoever is chosen or shared. */
type Line = { text: string; shared: boolean };
/** `who` is whose it will be, for once not whoever is chosen. */
type How = { shared?: boolean; alone?: boolean; who?: string };

export type Typing = {
  /** While it is, there is room for what this trip asks for. */
  open: boolean;
  /** Opens it with the cursor in the field, or puts it away. */
  start: () => void;
  stop: () => void;
  field: RefObject<HTMLInputElement | null>;
  value: string;
  setValue: (value: string) => void;
  /** What was typed before is taking its time to be saved. */
  isSlow: boolean;
  /** The thing being typed, as it would be listed. */
  thing: string | null;
  /** The ones before it on the same line. */
  before: string[];
  /** Enough is typed to look for it among the things. */
  finding: string | null;
  /** What is on the list and could be meant, in any bag. */
  found: PackingItem[];
  /** New things it could mean, the words themselves first. */
  offers: string[];
  /** Where a thing of this name would go. */
  placeFor: (name: string) => BagOnTrip | null;
  /** Where it goes, and everywhere it could. */
  into: BagOnTrip | null;
  setInto: (bag: Bag | null) => void;
  places: BagOnTrip[];
  /** Whose it will be, and everyone to choose from while that is open. */
  who: string;
  setWho: (who: string) => void;
  choices: Person[];
  /**
   * Adds what is typed, or this in place of its last piece. `alone` adds only
   * this, and leaves what is typed where it is.
   */
  add: (instead?: string, how?: How) => void;
  /** Empties the line for a found thing, and adds what stands before it. */
  addBefore: () => void;
  /** Saves more things for someone, each where such things go. */
  put: (who: string | null, text: string) => Promise<string[]>;
  /**
   * The same in one go, on the page before it is saved. Call it in a
   * transition: they show for as long as that lasts. Gives back what is new,
   * or null if it did not save, which it says itself.
   */
  addLines: (lines: Line[]) => Promise<string[] | null>;
  /** What was added last, for a screen reader. */
  added: string;
};

/**
 * Typing things into a bag, or onto the whole list. It looks for what is typed
 * and offers to add it at the same time, because "belt" can mean either.
 */
export function useTyping(
  bag: BagOnTrip | null,
  people: Person[],
  me: string | null,
): Typing {
  const { spaceKey, tripId, items, gone, bags, leg, show, say } = usePacking();
  const { state } = useRoom();
  const [open, setOpen] = useState(false);
  const line = `pack-${tripId}-${leg}`;
  const [value, setValue] = useKeptLine(line);
  const [added, setAdded] = useState("");
  const field = useRef<HTMLInputElement>(null);
  // Whose things go in, and where, is chosen for each bag.
  const [picked, setPicked] = useState<{ at: string; who: string }>();
  const [sent, setSent] = useState<{ at: string; to: string }>();
  const [isSaving, startTransition] = useTransition();
  useKeyboard(open);
  // Back puts the line away first. What was typed waits in it.
  useEffect(() => {
    if (!open) return;
    return closeOnBack(() => {
      setOpen(false);
      field.current?.blur();
    });
  }, [open]);

  const place = bag?.id ?? "";
  const person = people.find((one) => one.id === state.who);
  const owner = bag?.person_id ?? person?.id ?? null;
  // Read once the page has taken over: it can be kept on this phone.
  const usual = useSyncExternalStore(
    never,
    () => usualPerson(people.map(({ id }) => ({ id, isMe: id === me }))),
    () => (people.length === 1 ? people[0].id : me),
  );
  const shown = state.who === "shared" ? null : usual;
  const who = picked?.at === place ? picked.who : (owner ?? shown ?? "");

  const { before, typed } = lastThing(value);
  // Without a number that belongs to the last one: "boots, 3 socks".
  const earlier = before.replace(/[^,;\n]*$/, "");
  const words = typed.trim();
  const finding = open && words.length >= ENOUGH ? words : null;
  const listed = new Set(items.map((item) => nameKey(item.name)));
  const known = finding ? suggestPacking(finding) : [];
  const offers = finding
    ? [
        // Half a word is not offered beside the whole one: Enter still adds it.
        ...(known.some((name) => isHalfOf(finding, name))
          ? []
          : parseQuickAdd(finding).map(({ name }) => name)),
        ...known,
      ].filter(
        (name, at, all) =>
          !listed.has(nameKey(name)) &&
          all.findIndex((one) => one.toLowerCase() === name.toLowerCase()) ===
            at,
      )
    : [];

  /** Where one thing goes: where someone said, else where such things go. */
  const placeFor = (name: string, whose = who) => {
    if (sent?.at === place) {
      return bags.find((one) => one.id === sent.to) ?? null;
    }
    // What was got on the trip lies wherever there was room.
    if (leg === "home") return bag;
    return (
      staysIn(name, bag, bags, items, whose || null) ??
      guessBag(name, bag, bags, whose || null)
    );
  };
  const [thing] = parseQuickAdd(words);

  const save = (whose: string | null, parts: ReturnType<typeof sorted>) =>
    addThings(spaceKey, tripId, whose, toSave(parts), leg);
  const sorted = (text: string, whose = who) =>
    byPlace(parseQuickAdd(text), (name) => placeFor(name, whose));

  /** What adding these for someone does to the list. "" is shared. */
  const read = (things: QuickItem[], to: BagOnTrip | null, whose: string) =>
    readTyped(things, {
      items,
      gone,
      owners:
        whose === EACH_PERSON ? people.map(({ id }) => id) : [whose || null],
      bag: to,
      leg,
      tripId,
    });

  function add(instead?: string, how?: How) {
    const line =
      instead === undefined ? value : how?.alone ? instead : before + instead;
    addLine(line, how);
  }
  function addBefore() {
    setValue("");
    addLine(earlier);
  }
  function addLine(
    line: string,
    { shared = false, alone = false, who: whom = who }: How = {},
  ) {
    const text = line.trim();
    const parts = sorted(text, whom);
    if (parts.length === 0) return;
    if (!alone) {
      flyIntoBag(TYPED);
      setValue("");
    }
    const whose = shared ? "" : whom;
    const readings = parts.map(({ bag: to, things }) => ({
      to,
      ...read(things, to, whose),
    }));
    const fresh = readings.flatMap((one) => one.fresh);
    const moved = readings.flatMap((one) => one.moved);
    const back = readings.flatMap((one) => one.back);
    const here = readings.flatMap((one) => one.here);
    const changes = new Map(readings.flatMap((one) => [...one.changes]));
    // Of these there are more now than before.
    const more = [...here, ...moved, ...back].filter(
      ({ id, quantity }) => (changes.get(id)?.quantity ?? 0) > quantity,
    );
    startTransition(async () => {
      show(changes);
      let ids: string[] = [];
      const worked = await send(
        text,
        async () => {
          ids = await save(whose || null, parts);
        },
        // It never was in the line, and is offered again where it was tapped.
        alone ? () => ({ says: text }) : undefined,
      );
      if (!worked) return;
      const undo = async () => {
        if (ids.length > 0) await removeItems(spaceKey, ids);
        if (moved.length > 0) {
          await restoreItems(spaceKey, moved.map(placeOf), leg);
        }
        if (back.length > 0) {
          await restoreItems(spaceKey, back.map(placeOf), leg);
          await setComing(spaceKey, droppedOf(back), false);
        }
        if (more.length > 0) {
          await setAmounts(
            spaceKey,
            more.map(({ id, quantity }) => ({ id, quantity })),
          );
        }
      };
      const [first] = readings;
      const to =
        readings.length === 1 && first.to ? ` to ${first.to.name}` : "";
      if (fresh.length > 0) {
        const only = ids.length === 1 ? ids[0] : undefined;
        say(`Added ${nameThings(fresh)}${to}`, undo, only);
      } else if (moved.length > 0) {
        say(
          `Moved ${moved[0].name}${to} from ${moved[0].bag ?? "no bag"}`,
          undo,
        );
      } else if (back.length > 0) {
        say(`${back[0].name} is coming after all`, undo);
      } else if (more.length > 0) {
        const [{ id, name }] = more;
        say(`${name}, now ×${changes.get(id)?.quantity}`, undo);
      } else if (here.length > 0) {
        const [{ name, bag: at }] = here;
        say(`${name} is ${at ? `in ${at}` : "on the list"} already`);
      }
      setAdded(fresh.map(({ name }) => name).join(", "));
    });
  }

  async function addLines(lines: Line[]) {
    const parts = lines.flatMap(({ text, shared }) =>
      sorted(text).map((part) => ({ ...part, shared })),
    );
    const readings = parts.map(({ bag: to, things, shared }) =>
      read(things, to, shared ? "" : who),
    );
    show(new Map(readings.flatMap(({ changes }) => [...changes])));
    let ids: string[] = [];
    const worked = await saved(async () => {
      const to = toSave(parts).map((part, at) => ({
        ...part,
        shared: parts[at].shared,
      }));
      ids = await addThings(spaceKey, tripId, who || null, to, leg);
    });
    return worked ? ids : null;
  }

  const start = () => {
    // A phone only brings up its keyboard for a field that takes the cursor
    // while the finger is still tapping.
    flushSync(() => setOpen(true));
    // Still: the line rises onto the keyboard by itself. If Safari pushed the
    // page up for it, "Done adding" would be gone off the top.
    field.current?.focus({ preventScroll: true });
  };
  useGoOn(line, () => start);
  const send = useSending(line, (words) =>
    backInLine(line, words)
      ? { says: words, open: open ? undefined : start }
      : null,
  );

  const found = finding ? findThings(items, finding) : [];
  return {
    open,
    start,
    stop: () => {
      // Someone who typed a new thing and taps Done meant to add it. One that
      // was found is there already, and only what stands before it is new.
      if (found.length === 0) add();
      else addBefore();
      setValue("");
      setSent(undefined);
      setOpen(false);
      field.current?.blur();
    },
    field,
    value,
    setValue,
    isSlow: useLasting(isSaving, SLOW_MS),
    thing: thing?.name ?? null,
    before: parseQuickAdd(earlier).map(({ name }) => name),
    finding,
    found,
    offers,
    placeFor,
    into: thing
      ? placeFor(thing.name)
      : sent?.at === place
        ? (bags.find((one) => one.id === sent.to) ?? null)
        : bag,
    setInto: (to) => setSent({ at: place, to: to?.id ?? NO_BAG }),
    places: bags,
    who,
    setWho: (next) => {
      setPicked({ at: place, who: next });
      keepPerson(next || null);
    },
    choices: owner || people.length < 2 ? [] : people,
    add,
    addBefore,
    put: (whose, text) => save(whose, sorted(text)),
    addLines,
    added,
  };
}

/** What is typed goes in that bag, which stands out for as long as it does. */
export const isAimed = ({ open, thing, into }: Typing, bag: Bag) =>
  open && thing !== null && into?.id === bag.id;

/** "jean" is half of "Jeans", and "hat" is not half of "Hat box". */
function isHalfOf(typed: string, name: string): boolean {
  return (
    name.length > typed.length &&
    name.toLowerCase().startsWith(typed.toLowerCase()) &&
    name[typed.length] !== " "
  );
}

/** Less than this is a browser's own bar, not a keyboard. */
const KEYBOARD = 120;

/** What typing keeps going through: tapping a thing in must not end it. */
function keepField(event: MouseEvent) {
  const on = event.target instanceof Element ? event.target : null;
  if (
    on?.closest("[data-foot=typing], [data-adding]") &&
    !on.closest("input, select")
  ) {
    event.preventDefault();
  }
}

/**
 * Keeps `--keyboard` at the height a phone's keyboard covers, so what is typed
 * into stands on it instead of under it, and keeps the keyboard up while
 * things are tapped.
 */
function useKeyboard(on: boolean) {
  useEffect(() => {
    const view = window.visualViewport;
    if (!on || !view) return;
    const root = document.documentElement;
    const measure = () => {
      const covered = window.innerHeight - view.height - view.offsetTop;
      // Zoomed in, the view is small for another reason.
      const up = view.scale < 1.05 && covered > KEYBOARD;
      root.style.setProperty("--keyboard", up ? `${covered}px` : "0px");
      root.toggleAttribute("data-keyboard", up);
    };
    measure();
    view.addEventListener("resize", measure);
    view.addEventListener("scroll", measure);
    document.addEventListener("mousedown", keepField);
    return () => {
      document.removeEventListener("mousedown", keepField);
      view.removeEventListener("resize", measure);
      view.removeEventListener("scroll", measure);
      root.style.removeProperty("--keyboard");
      root.removeAttribute("data-keyboard");
    };
  }, [on]);
}
