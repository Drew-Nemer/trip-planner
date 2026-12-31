"use client";

import { Suspense, startTransition, use, useMemo } from "react";
import { SheetPanel } from "@/components/sheet";
import type { Person } from "@/lib/database.types";
import { Whose } from "../room/type-in";
import type { Typing } from "../room/use-typing";
import { usePacking } from "../selection";
import { headingFor, type TripFacts } from "./facts";
import { suggest } from "./suggest";
import { All } from "./suggested-things";
import { useTurnedDown } from "./turned-down";
import { useAddMany } from "./use-add-many";

type Props = {
  /** From `readTripFacts`, handed over without awaiting it. */
  facts: Promise<TripFacts | null>;
  people: Person[];
  typing: Typing;
  onClose: () => void;
};

/**
 * The first step of packing: everything her plans, the weather and the length
 * of the trip ask for, to add in one go or one by one. It leaves out what is on
 * the list, so it can be opened again at any time.
 */
export function WhatToBring(props: Props) {
  return (
    <Suspense
      fallback={
        <SheetPanel title="What to bring" onClose={props.onClose}>
          <p className="min-h-40 text-muted-foreground">Reading your plans…</p>
        </SheetPanel>
      }
    >
      <Opened {...props} />
    </Suspense>
  );
}

function Opened({ facts: reading, people, typing, onClose }: Props) {
  const facts = use(reading);
  const { tripId, bags, items, gone } = usePacking();
  const who = typing.who || null;
  const { names: turnedDown, turn } = useTurnedDown(tripId, who);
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
  const addMany = useAddMany(typing);

  return (
    <SheetPanel
      title={facts ? headingFor(facts) : "What to bring"}
      isLong
      onClose={onClose}
    >
      <div className="-mt-2 mb-4 grid gap-3">
        {found.length > 0 && (
          <p className="text-muted-foreground">
            Cross off what you don’t need, then add the rest.
          </p>
        )}
        {typing.choices.length > 0 && (
          <p className="flex items-center gap-2 text-sm font-semibold">
            For <Whose typing={typing} named />
          </p>
        )}
      </div>
      {!facts ? (
        <p className="font-semibold">
          Your plans can’t be read right now. Close this and add what comes to
          mind, or start with the basics.
        </p>
      ) : found.length > 0 ? (
        <All
          // Someone else has other things on the list.
          key={who}
          found={found}
          turnedDown={turnedDown}
          onAdd={(one) => typing.add(one.typed, { shared: one.shared })}
          onAddMany={addMany}
          onAddRest={async (some) => {
            const worked = await addMany(some);
            // With the page behind it, which said there was nothing yet.
            if (worked) startTransition(onClose);
            return worked;
          }}
          onDone={onClose}
          onTurn={turn}
        />
      ) : (
        <p className="font-semibold">
          Everything we would suggest is on the list.
        </p>
      )}
    </SheetPanel>
  );
}
