"use client";

import { useState } from "react";
import { QuickAdd } from "@/components/quick-add";
import type { Person } from "@/lib/database.types";

/** The packing add box, with a small picker for whose item it is. */
export function PackingQuickAdd({
  people,
  defaultPersonId,
  onAdd,
}: {
  people: Person[];
  defaultPersonId: string | null;
  onAdd: (personId: string | null, input: string) => Promise<unknown>;
}) {
  const [personId, setPersonId] = useState(defaultPersonId ?? "");
  return (
    <QuickAdd
      onAdd={(input) => onAdd(personId || null, input)}
      label="Add things to pack"
      placeholder="3 socks, charger, toothbrush"
      aside={
        people.length > 0 && (
          <select
            aria-label="Who is it for"
            className="input w-auto max-w-28 shrink-0 px-2"
            value={personId}
            onChange={(event) => setPersonId(event.target.value)}
          >
            <option value="">Shared</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        )
      }
    />
  );
}
