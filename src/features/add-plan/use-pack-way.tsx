"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { EACH_PERSON } from "@/features/spaces/by-person";
import { addThings, takeThingsOut } from "./actions";
import { BagChip, type Named, WhoChip } from "./other-chips";
import type { Way } from "./way";

/** The pictures of clothes are a lot of drawing, fetched when wanted. */
const Suggestions = dynamic(() => import("./pack-suggestions"));

/** Shared with the packing page's own box. */
const LAST_PERSON = "last-person";

/**
 * Whose things are typed: whoever was picked last, "Shared" too. Until then
 * they are of who uses this device, or of the only one there is.
 */
function usualPerson(people: Named[], me: string | null): string | null {
  const mine = me ?? (people.length === 1 ? people[0].id : null);
  try {
    const kept = localStorage.getItem(LAST_PERSON);
    if (kept === "") return null;
    return kept === EACH_PERSON || people.some(({ id }) => id === kept)
      ? kept
      : mine;
  } catch {
    return mine;
  }
}

export type PackWay = Way & {
  open: (on: { who?: string; bag?: string }) => void;
};

/** Things to pack, several on one line, or one with a tap on its picture. */
export function usePackWay({
  spaceKey,
  tripId,
  text,
  people,
  me,
  bags,
  listed,
  onSuggested,
}: {
  spaceKey: string;
  tripId: string;
  text: string;
  people: Named[];
  me: string | null;
  bags: Named[];
  /** The names on the list already. */
  listed: string[];
  /** Adds the line with this in place of its last piece. */
  onSuggested: (line: string) => void;
}): PackWay {
  const [who, setWho] = useState<string | null>(null);
  const [bag, setBag] = useState<string | null>(null);
  const inBag = bags.find(({ id }) => id === bag);
  return {
    label: "Things to pack",
    example: "Black boots, 3 sweaters",
    button: "Add",
    chips: (
      <>
        <WhoChip
          people={people}
          who={who}
          nobody="Shared"
          each
          onPick={(next) => {
            setWho(next);
            try {
              localStorage.setItem(LAST_PERSON, next ?? "");
            } catch {
              // It is only asked again next time.
            }
          }}
        />
        <BagChip bags={bags} bag={inBag?.id ?? null} onPick={setBag} />
      </>
    ),
    below: <Suggestions text={text} listed={listed} onPick={onSuggested} />,
    save: async () => {
      const added = await addThings(
        spaceKey,
        tripId,
        who,
        inBag?.id ?? null,
        text,
      );
      const what = text.trim().replace(/\s*[,;]\s*$/, "");
      const said = what[0].toUpperCase() + what.slice(1);
      if (added.length === 0) return { words: `${said}: on your list already` };
      return {
        words: `${said} ${inBag ? `in ${inBag.name}` : "on the packing list"}`,
        undo: () => takeThingsOut(spaceKey, added),
      };
    },
    // Whose they are and the bag stay for the next line.
    clear: () => () => {},
    open: (on) => {
      setWho(on.who ?? usualPerson(people, me));
      setBag(on.bag ?? null);
    },
  };
}
