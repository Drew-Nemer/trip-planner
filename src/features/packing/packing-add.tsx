"use client";

import { PersonQuickAdd } from "@/components/person-quick-add";
import { QuickAdd } from "@/components/quick-add";
import type { Person } from "@/lib/database.types";
import { ReadyLists } from "./ready-lists";
import { suggestPacking } from "./words";

type Add = (input: string) => Promise<unknown>;

/**
 * The add box at the top of the packing list: type and press Enter, tap a
 * guess while typing, or open a ready-made list and tap what is coming.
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
  return (
    <PersonQuickAdd
      people={people}
      defaultPersonId={defaultPersonId}
      offerEach
      onAdd={onAdd}
      label="Add things to pack"
      placeholder="Socks, charger…"
      suggest={suggestPacking}
      below={(personId) => (
        <ReadyLists
          days={days}
          personId={personId}
          listed={listed}
          onAdd={onAdd}
        />
      )}
    />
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
