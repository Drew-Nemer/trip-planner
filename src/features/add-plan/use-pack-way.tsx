"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { removeItems } from "@/features/packing/actions";
import type { Asked } from "@/features/packing/suggest/suggest";
import { EACH_PERSON } from "@/features/spaces/by-person";
import type { Bag, PackingItem, Person } from "@/lib/database.types";
import { addThings, type Packed, takeThingsOut } from "./actions";
import { BagChip, type Named, WhoChip } from "./other-chips";
import type * as Places from "./pack-places";
import type { Saved, Way } from "./way";

/**
 * The pictures of clothes are a lot of drawing, fetched when wanted. With
 * nothing in their place the whole panel would wait, and drop the keyboard.
 */
const Suggestions = dynamic(() => import("./pack-suggestions"), {
  loading: () => null,
});
/** So are the names of things, which say what goes in which bag. */
const readPlaces = () => import("./pack-places");

/** Shared with the packing page's own box. */
const LAST_PERSON = "last-person";

/** Whoever was picked last, "Shared" too, and until then the only one there is. */
function usualPerson(people: Named[]): string | null {
  const alone = people.length === 1 ? people[0].id : null;
  try {
    const kept = localStorage.getItem(LAST_PERSON);
    if (kept === "") return null;
    return kept === EACH_PERSON || people.some(({ id }) => id === kept)
      ? kept
      : alone;
  } catch {
    return alone;
  }
}

export type PackBag = Pick<Bag, "id" | "name" | "kind" | "person_id"> & {
  /** The bag it lies in. */
  inside: string | null;
};

/** What there is to say about packing for this trip. */
export type PackingTo = {
  people: Pick<Person, "id" | "name" | "sex">[];
  bags: PackBag[];
  /** Everything on the packing list, and what is not coming after all. */
  listed: (Asked["items"][number] & Pick<PackingItem, "bag_id">)[];
  /** From `readTripFacts`, not awaited. */
  facts: Promise<Asked["facts"] | null>;
};

export type PackWay = Way & {
  /** Whoever is being packed for. */
  who: string | null;
  open: (on: { who?: string; bag?: string }) => void;
};

/** Things to pack, several on one line, or one with a tap on its picture. */
export function usePackWay({
  spaceKey,
  tripId,
  days,
  text,
  people,
  bags,
  listed,
  facts,
  onSuggested,
  onText,
  onSay,
}: PackingTo & {
  spaceKey: string;
  tripId: string;
  days: string[];
  text: string;
  /** Adds the line with this in place of its last piece. */
  onSuggested: (line: string) => void;
  /** Changes the line without adding it. */
  onText: (line: string) => void;
  /** Says what was done beside adding, with its Undo. */
  onSay: (what: Saved) => void;
}): PackWay {
  const [who, setWho] = useState<string | null>(null);
  /** The bag it was opened on, and the one picked by hand: null for none. */
  const [at, setAt] = useState<string>();
  const [pick, setPick] = useState<string | null>();
  // One toothpaste does for everyone, whoever is being packed for.
  const forAll = useRef(false);

  const [isUsed, setUsed] = useState(false);
  const [places, setPlaces] = useState<typeof Places | null>(null);
  useEffect(() => {
    // Without them the bag that is open is said, and saving asks again.
    if (isUsed) readPlaces().then(setPlaces, () => {});
  }, [isUsed]);

  const find = (id: string | null | undefined) =>
    bags.find((bag) => bag.id === id) ?? null;
  const where = {
    bags,
    who,
    listed,
    open: find(at),
    picked: pick === undefined ? undefined : find(pick),
  };
  // The last thing on the line is the one being typed.
  const last = places?.placesFor(text, where).last;
  const into = last === undefined ? (where.picked ?? where.open) : last;

  async function put(whose: string | null, line: string) {
    const { placesFor } = await readPlaces();
    const { parts, to } = placesFor(line, { ...where, who: whose });
    if (parts.length === 0) return null;
    return { parts, did: await addThings(spaceKey, tripId, whose, to) };
  }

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
        <BagChip bags={bags} bag={into?.id ?? null} onPick={setPick} />
      </>
    ),
    below: (
      <Suggestions
        text={text}
        tripId={tripId}
        days={days}
        who={who}
        people={people}
        bags={bags}
        into={where.picked === undefined ? where.open : where.picked}
        listed={listed}
        facts={facts}
        onPick={(line, { shared }) => {
          forAll.current = shared;
          onSuggested(line);
        }}
        onText={onText}
        onSay={onSay}
        onList={async (whose, line) =>
          (await put(whose, line))?.did.added ?? []
        }
        onTakeOut={(ids) => removeItems(spaceKey, ids)}
      />
    ),
    save: async () => {
      const whose = forAll.current ? null : who;
      forAll.current = false;
      const made = await put(whose, text);
      if (!made) return { words: "Nothing to pack on that line" };
      const { parts, did } = made;
      return {
        words: sayPacked(text, parts, did),
        undo: isNothing(did) ? undefined : () => takeThingsOut(spaceKey, did),
      };
    },
    who,
    // Whose they are and the bag stay for the next line.
    clear: () => () => {},
    open: (on) => {
      setWho(on.who ?? usualPerson(people));
      setAt(on.bag);
      setPick(undefined);
      setUsed(true);
    },
  };
}

const isNothing = ({ added, before }: Packed) =>
  added.length === 0 &&
  before.places.length === 0 &&
  before.amounts.length === 0;

const listing = new Intl.ListFormat("en", { type: "conjunction" });

function sayPacked(
  text: string,
  parts: { bag: PackBag | null }[],
  { added, moved, back, more }: Packed,
): string {
  const what = text.trim().replace(/\s*[,;]\s*$/, "");
  const said = what[0].toUpperCase() + what.slice(1);
  const names = parts.flatMap(({ bag }) => bag?.name ?? []);
  const isAllInBags = names.length === parts.length;
  if (added.length > 0) {
    return `${said} ${isAllInBags ? `in ${listing.format(names)}` : "on the packing list"}`;
  }
  if (moved.length > 0) {
    return `${listing.format(moved)} moved to ${listing.format(names)}`;
  }
  if (back.length > 0) {
    return `${listing.format(back)} ${back.length > 1 ? "are" : "is"} coming after all`;
  }
  // As the packing page's own line says it.
  return more.length > 0
    ? listing.format(more.map(({ name, now }) => `${name}, now ×${now}`))
    : `${said}: on your list already`;
}
