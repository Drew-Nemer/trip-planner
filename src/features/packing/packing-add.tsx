"use client";

import { useState } from "react";
import { PersonQuickAdd } from "@/components/person-quick-add";
import type { Person } from "@/lib/database.types";
import { ReadyLists } from "./ready-lists";
import { suggestPacking } from "./words";

/**
 * The panel that adds things to pack: type and press Enter, tap a guess while
 * typing, or open one of the ready-made lists below and tap what is coming.
 */
export function PackingAdd({
  people,
  defaultPersonId,
  listed,
  days,
  opensOn,
  onAdd,
}: {
  people: Person[];
  defaultPersonId: string | null;
  /** How long the trip is, for the amounts in the ready-made lists. */
  days: number;
  /** Names already on the list, lower case. */
  listed: string[];
  /** The ready-made list to start on, by its key. */
  opensOn?: string;
  onAdd: (personId: string | null, input: string) => Promise<unknown>;
}) {
  const [added, setAdded] = useState("");
  return (
    <PersonQuickAdd
      people={people}
      defaultPersonId={defaultPersonId}
      offerEach
      leads
      onAdd={async (personId, input) => {
        await onAdd(personId, input);
        setAdded(input);
      }}
      label="Add things to pack"
      placeholder="Socks, charger…"
      suggest={suggestPacking}
      below={(personId) => (
        <>
          {/* The panel covers the bag, so it says what just went on the list. */}
          <p
            aria-live="polite"
            className="-mt-2 text-sm text-muted-foreground empty:hidden"
          >
            {added && `Added ${added}`}
          </p>
          <ReadyLists
            personId={personId}
            days={days}
            listed={listed}
            opensOn={opensOn}
            onAdd={onAdd}
          />
        </>
      )}
    />
  );
}
