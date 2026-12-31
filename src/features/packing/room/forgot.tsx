"use client";

import { Check } from "lucide-react";
import { Suspense, use, useEffect, useMemo, useState } from "react";
import { EACH_PERSON } from "@/features/spaces/by-person";
import type { Person } from "@/lib/database.types";
import { usePacking } from "../selection";
import type { TripFacts } from "../suggest/facts";
import { hasOthers, inPlaces, lastLook } from "../suggest/last-look";
import { type Suggestion, suggest } from "../suggest/suggest";
import { focusNext, Quiet } from "../suggest/suggested-things";
import { useTurnedDown } from "../suggest/turned-down";
import { useAdding, useFacts, useIdeas } from "./adding";
import { Offer } from "./type-in";
import { useRoom } from "./view-state";

type Props = {
  people: Person[];
  /** Whoever uses this phone. */
  me: string | null;
  /** Hears the name of each thing that is added here. */
  onTake: (name: string) => void;
  /** Hears whether there is anything to ask about. */
  onShown: (isShown: boolean) => void;
};

/**
 * The last question before the bags are closed: a few things this trip asks
 * for that never made it onto the list. "All packed" only knows the list.
 */
export function Forgot(props: Props) {
  const facts = useFacts();
  return (
    facts && (
      <Suspense>
        <Asked {...props} facts={facts} />
      </Suspense>
    )
  );
}

function Asked({
  people,
  me,
  onTake,
  onShown,
  facts: reading,
}: Props & { facts: Promise<TripFacts | null> }) {
  const facts = use(reading);
  const { tripId, bags, items, gone, coming, comes } = usePacking();
  const typing = useAdding();
  const showIdeas = useIdeas();
  const { state } = useRoom();
  // On a phone that doesn't know whose it is, it asks for the first of them, as
  // the panel with all the ideas does.
  const who =
    typing.who || (state.who === "shared" ? null : (people[0]?.id ?? null));
  const { names: turnedDown } = useTurnedDown(tripId, who);
  const found = useMemo(
    () =>
      facts
        ? suggest({
            facts,
            items: [...items, ...gone],
            people,
            who,
            bags: bags.map((bag) => bag.kind),
            turnedDown,
          })
        : [],
    [facts, items, gone, people, who, bags, turnedDown],
  );
  const best = useMemo(
    () => lastLook(found, itemsOf(items, who, people)),
    [found, items, who, people],
  );

  // What stands where is kept, so that nothing moves between two quick taps.
  const [places, setPlaces] = useState<(string | null)[]>([]);
  const names = best.map(({ name }) => name);
  const now = inPlaces(places, names, coming);
  if (now.length !== places.length || now.some((one, at) => one !== places[at]))
    setPlaces(now);
  // As it was offered: once it is on the list it is no idea any more.
  const [taken, setTaken] = useState<Record<string, Suggestion>>({});

  const isShown = now.some((name) => name !== null);
  useEffect(() => {
    onShown(isShown);
    return () => onShown(false);
  }, [isShown, onShown]);

  if (!isShown) return null;
  const add = (one: Suggestion) => {
    focusNext();
    setTaken((before) => ({ ...before, [one.name]: one }));
    comes(one.name);
    onTake(one.name);
    typing.add(one.typed, {
      shared: one.shared,
      alone: true,
      who: who ?? undefined,
    });
  };
  const most = found.filter(({ often, isExtra }) => !often && !isExtra).length;
  const owner = people.find(({ id }) => id === who);
  const whose =
    people.length < 2 || (owner && owner.id === me)
      ? "your"
      : owner
        ? `${owner.name}’s`
        : "the";

  return (
    <section
      aria-label="Forgot anything?"
      className="mt-7 rounded-3xl bg-white/70 p-3.5 pb-1.5"
    >
      <h2 className="font-display text-2xl leading-7">Forgot anything?</h2>
      <p className="mb-3 text-sm font-semibold text-muted-foreground">
        Not on {whose} list yet. Tap one to add it.
      </p>
      <ul
        data-offers
        data-last-look
        className="grid grid-cols-4 gap-2 sm:grid-cols-[repeat(4,6.5rem)]"
      >
        {now.map((name, at) => {
          const one = best.find((idea) => idea.name === name);
          const added = name !== null && taken[name];
          return (
            // The place stays, and what stands in it goes.
            // biome-ignore lint/suspicious/noArrayIndexKey: it is the place
            <li key={at} className="flex *:w-full">
              {one ? (
                <Offer
                  name={one.name}
                  className="w-full!"
                  onAdd={() => add(one)}
                />
              ) : (
                added && <Quiet one={added} badge={<Check strokeWidth={3} />} />
              )}
            </li>
          );
        })}
      </ul>
      {hasOthers(now, names) ? (
        <button
          type="button"
          className="min-h-11 w-full cursor-pointer text-base font-bold underline-offset-4 hover:underline"
          onClick={showIdeas}
        >
          {most === 1 ? "See 1 more idea" : `See all ${most} ideas`}
        </button>
      ) : (
        <div className="h-2" />
      )}
    </section>
  );
}

/** What someone has on the list themselves, shared things included. */
function itemsOf<Item extends { person_id: string | null }>(
  items: Item[],
  who: string | null,
  people: Person[],
): Item[] {
  if (people.length < 2) return items;
  // One for each: what one of them has, another can still have forgotten.
  if (who === EACH_PERSON) return items.filter((item) => !item.person_id);
  return items.filter(({ person_id }) => !person_id || person_id === who);
}
