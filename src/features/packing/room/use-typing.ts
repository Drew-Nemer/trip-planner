"use client";

import { useEffect, useState, useTransition } from "react";
import { lastPiece } from "@/components/quick-add";
import { saved } from "@/components/save-failed";
import { EACH_PERSON } from "@/features/spaces/by-person";
import type { Bag, Person } from "@/lib/database.types";
import {
  addFromTrip,
  addPackingItems,
  addToBag,
  restoreItems,
} from "../actions";
import { parseQuickAdd } from "../quick-add";
import { placeOf, usePacking } from "../selection";
import { ENOUGH, readTyped } from "../typing";
import { nameKey, suggestPacking } from "../words";
import { useRoom } from "./view-state";

export type Typing = {
  /** On a phone the field shows once it is asked for. */
  open: boolean;
  setOpen: (open: boolean) => void;
  value: string;
  setValue: (value: string) => void;
  /** Enough is typed to look for it among the things. */
  finding: string | null;
  /** New things it could mean, the words themselves first. */
  offers: string[];
  /** Whose it will be, and everyone to choose from while that is open. */
  who: string;
  setWho: (who: string) => void;
  choices: Person[];
  /** Adds what is typed, or this in place of its last piece. */
  add: (instead?: string) => void;
  /** What was added last, for a screen reader. */
  added: string;
};

/**
 * Typing things into a bag, or onto the whole list. It looks for what is typed
 * and offers to add it at the same time, because "belt" can mean either.
 */
export function useTyping(bag: Bag | null, people: Person[]): Typing {
  const { spaceKey, tripId, items, leg, show, say } = usePacking();
  const { state } = useRoom();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [added, setAdded] = useState("");
  // Whose things go in is chosen for each bag.
  const [picked, setPicked] = useState<{ at: string; who: string }>();
  const [, startTransition] = useTransition();
  useKeyboard(open);

  const place = bag?.id ?? "";
  const person = people.find((one) => one.id === state.who);
  const owner = bag?.person_id ?? person?.id ?? null;
  const who = picked?.at === place ? picked.who : (owner ?? "");

  const { before, typed } = lastPiece(value);
  const words = typed.trim();
  const finding = words.length >= ENOUGH ? words : null;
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

  function add(instead?: string) {
    const text = (instead === undefined ? value : before + instead).trim();
    if (!text) return;
    setValue("");
    const reading = readTyped(parseQuickAdd(text), {
      items,
      owners: who === EACH_PERSON ? people.map((one) => one.id) : [who || null],
      bag,
      leg,
      tripId,
    });
    startTransition(async () => {
      show(reading.changes);
      const worked = await saved(() =>
        leg === "home"
          ? addFromTrip(spaceKey, tripId, who || null, bag?.id ?? null, text)
          : bag
            ? addToBag(spaceKey, tripId, who || null, bag.id, text)
            : addPackingItems(spaceKey, tripId, who || null, text),
      );
      // The words come back if they did not save, unless more was typed.
      if (!worked) return setValue((now) => now || text);
      const [moved] = reading.moved;
      const [here] = reading.here;
      if (moved?.bag) {
        say(`Moved ${moved.name} here from ${moved.bag}`, () =>
          restoreItems(spaceKey, reading.moved.map(placeOf), leg),
        );
      } else if (here && reading.fresh.length === 0) {
        say(`${here.name} is ${bag ? "in here" : "on the list"} already`);
      } else if (state.view !== "open") {
        // It is filed under its kind, which can be out of sight.
        const [only, ...more] = reading.fresh;
        say(
          more.length > 0
            ? `Added ${more.length + 1} things`
            : `Added ${only.name}`,
        );
      }
      setAdded(reading.fresh.map(({ name }) => name).join(", "));
    });
  }

  return {
    open,
    setOpen,
    value,
    setValue,
    finding,
    offers,
    who,
    setWho: (next) => setPicked({ at: place, who: next }),
    choices: owner || people.length < 2 ? [] : people,
    add,
    added,
  };
}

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
  if (on?.closest("[data-foot=typing]") && !on.closest("input, select")) {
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
    };
  }, [on]);
}
