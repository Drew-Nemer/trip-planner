"use client";

import { useState } from "react";
import { PersonQuickAdd } from "@/components/person-quick-add";
import { QuickAdd } from "@/components/quick-add";
import type { Person } from "@/lib/database.types";
import { ListsButton, ReadyLists } from "./ready-lists";
import { suggestPacking } from "./words";

type Add = (input: string) => Promise<unknown>;

/**
 * The add box at the top of the packing list: type and press Enter, tap a
 * guess while typing, or open a ready-made list and tap what is coming. A new
 * list shows the ready-made ones in a row; once things are on it they wait
 * behind one button in the box.
 */
export function PackingAdd({
  people,
  defaultPersonId,
  listed,
  days,
  onAdd,
}: {
  people: Person[];
  defaultPersonId: string | null;
  /** How long the trip is, for the amounts in the ready-made lists. */
  days: number;
  /** Names already on the list, lower case. */
  listed: string[];
  onAdd: (personId: string | null, input: string) => Promise<unknown>;
}) {
  // Settled on arrival, so the row does not vanish from under the first tap.
  const [started] = useState(listed.length > 0);
  const [added, setAdded] = useState<string | null>(null);
  const lists = { days, listed, onAdd };
  return (
    <>
      <PersonQuickAdd
        people={people}
        defaultPersonId={defaultPersonId}
        offerEach
        onAdd={async (personId, input) => {
          await onAdd(personId, input);
          setAdded(input);
        }}
        label="Add things to pack"
        placeholder={started ? "Add things" : "Socks, charger…"}
        suggest={suggestPacking}
        inside={
          started
            ? (personId) => <ListsButton personId={personId} {...lists} />
            : undefined
        }
        below={
          started
            ? undefined
            : (personId) => <ReadyLists personId={personId} {...lists} />
        }
      />
      {/* The panel covers the list, so it says what just went on it. */}
      <p aria-live="polite" className="mt-2 text-sm text-muted-foreground">
        {added && `Added ${added}`}
      </p>
    </>
  );
}

/** The add row at the end of a bag, with the same guesses while typing. */
export function BagAdd({ bag, onAdd }: { bag: string; onAdd: Add }) {
  return (
    <QuickAdd
      onAdd={onAdd}
      label={`Add to ${bag}`}
      placeholder={`Add to ${bag}`}
      suggest={suggestPacking}
    />
  );
}
