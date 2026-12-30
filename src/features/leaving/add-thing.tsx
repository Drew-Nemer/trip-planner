"use client";

import { type ReactNode, useEffect, useId, useState } from "react";
import { QuickAdd } from "@/components/quick-add";
import { SheetPanel } from "@/components/sheet";
import { lastThing } from "@/features/packing/last-thing";
import { AddedRow, type BagToPutIn } from "./added-row";
import type { CheckedThing } from "./check";
import { Chips } from "./chips";

/** What people mostly bring back, for one tap. */
const SOUVENIRS = [
  "Mug",
  "Magnet",
  "Postcard",
  "Chocolates",
  "T-shirt",
  "Ornament",
];
/** As many of her own things as fit on a line or two. */
const MOST_FOUND = 5;

const LABELS = {
  souvenir: "Type a gift, like “Mug for Mom”",
  morning: "Type what stays out",
  spot: "Type what you found",
};

export type NewThing = {
  text: string;
  as: keyof typeof LABELS;
};

/**
 * Adds things while leaving, one after another: a line to type in, with what
 * was just added above it. Each is saved as it is typed, so there is nothing
 * to confirm. Who a gift is for can be typed with it, or tapped once it's
 * there.
 */
export function AddThing({
  spaceKey,
  tripId,
  title,
  kinds,
  whoFor,
  bags,
  things,
  find,
  onAdd,
  onAnswer,
  onClose,
}: {
  spaceKey: string;
  tripId: string;
  title: string;
  /** What it can be, the likeliest first. With one, nothing is asked. */
  kinds: NewThing["as"][];
  /** Who gifts are likely for, by name. */
  whoFor: string[];
  bags: BagToPutIn[];
  /** Everything on the check, to show what was added as it is now. */
  things: CheckedThing[];
  /** Names on the packing list that match, so nothing is listed twice. */
  find: (typed: string) => string[];
  /** Resolves to the things meant, new or on the list already. */
  onAdd: (thing: NewThing) => Promise<{ fresh: string[]; known: string[] }>;
  onAnswer: (id: string, as: "in" | "out") => void;
  onClose: () => void;
}): ReactNode {
  const line = useId();
  const [as, setAs] = useState(kinds[0]);
  const [added, setAdded] = useState<{ id: string; isNew: boolean }[]>([]);
  const [opened, setOpened] = useState<string | null>(null);
  // Whoever got a gift comes first next time, not while someone is tapping.
  const [names] = useState(whoFor);

  // There is only something to tap for a gift. The rest starts with typing.
  const [toType] = useState(kinds[0] !== "souvenir");
  useEffect(() => {
    if (toType) document.getElementById(line)?.focus();
  }, [toType, line]);

  async function add(text: string) {
    const { fresh, known } = await onAdd({ text, as });
    const now = [
      ...known.map((id) => ({ id, isNew: false })),
      ...fresh.map((id) => ({ id, isNew: true })),
    ];
    setAdded((before) => [
      ...before.filter(({ id }) => !now.some((one) => one.id === id)),
      ...now,
    ]);
    setOpened(fresh.at(-1) ?? null);
  }

  return (
    <SheetPanel title={title} onClose={onClose}>
      {kinds.length > 1 && (
        <Chips
          quiet
          label="What is it"
          choices={[
            { key: "morning", name: "Needed in the morning" },
            { key: "souvenir", name: "Souvenir" },
          ]}
          chosen={as}
          onChoose={(key) => key && setAs(key as NewThing["as"])}
        />
      )}
      <ul className="mt-3 rounded-2xl border border-border px-2 [&>li+li]:border-t [&>li+li]:border-border">
        {added.map(({ id, isNew }) => {
          const thing = things.find(({ item }) => item.id === id);
          return (
            thing && (
              <AddedRow
                key={id}
                spaceKey={spaceKey}
                tripId={tripId}
                thing={thing}
                isNew={isNew}
                isOpen={id === opened}
                whoFor={names}
                bags={bags}
                onOpen={() => setOpened(id === opened ? null : id)}
                onAnswer={(as) => onAnswer(id, as)}
              />
            )
          );
        })}
        <li className="pb-1">
          <QuickAdd
            key={as}
            line
            leads
            id={line}
            label={LABELS[as]}
            onAdd={add}
            suggest={(typed) =>
              as === "souvenir"
                ? SOUVENIRS.filter((name) =>
                    name.toLowerCase().startsWith(typed.toLowerCase()),
                  )
                : find(typed).slice(0, MOST_FOUND)
            }
            last={lastThing}
          />
        </li>
      </ul>
    </SheetPanel>
  );
}
