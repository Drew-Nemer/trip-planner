"use client";

import { Suspense, use, useMemo, useState } from "react";
import { saved } from "@/components/save-failed";
import { SheetPanel } from "@/components/sheet";
import type { Person } from "@/lib/database.types";
import { removeItems } from "../actions";
import { Whose } from "../room/type-in";
import type { Typing } from "../room/use-typing";
import { usePacking } from "../selection";
import { headingFor, type TripFacts } from "./facts";
import { suggest } from "./suggest";
import { All } from "./suggested-things";
import { useTurnedDown } from "./turned-down";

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
  const { tripId, spaceKey, bags, items, gone, say } = usePacking();
  const who = typing.who || null;
  const { names: turnedDown, turn } = useTurnedDown(tripId, who);
  const [isAdding, setAdding] = useState(false);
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
  const most = found.filter(({ isExtra, often }) => !isExtra && !often);

  async function addMost() {
    setAdding(true);
    const lineOf = (shared: boolean) =>
      most
        .filter((one) => one.shared === shared)
        .map(({ typed }) => typed)
        .join(", ");
    let ids: string[] = [];
    const worked = await saved(async () => {
      const [own, shared] = [lineOf(false), lineOf(true)];
      ids = [
        ...(own ? await typing.put(who, own) : []),
        ...(shared ? await typing.put(null, shared) : []),
      ];
    });
    setAdding(false);
    if (!worked) return;
    onClose();
    say(`Added ${ids.length} things`, () => removeItems(spaceKey, ids));
  }

  return (
    <SheetPanel
      title={facts ? headingFor(facts) : "What to bring"}
      onClose={onClose}
    >
      <div className="-mt-2 mb-4 grid gap-3">
        {found.length > 0 && (
          <p className="text-muted-foreground">
            Cross off what you don’t need and add the rest at once, or tap
            things one by one.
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
          onTurn={turn}
        />
      ) : (
        <p className="font-semibold">
          Everything we would suggest is on the list.
        </p>
      )}
      {most.length > 1 && (
        <div className="sticky bottom-0 -mx-5 -mb-5 border-t border-border bg-card px-5 py-3 sm:-mx-6 sm:-mb-6 sm:px-6">
          <button
            type="button"
            className="btn btn-primary w-full"
            disabled={isAdding}
            onClick={addMost}
          >
            {isAdding ? "Adding…" : `Add the ${most.length} most people bring`}
          </button>
        </div>
      )}
    </SheetPanel>
  );
}
