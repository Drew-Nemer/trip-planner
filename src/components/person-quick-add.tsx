"use client";

import { useEffect, useState } from "react";
import { QuickAdd } from "@/components/quick-add";
import type { Person } from "@/lib/database.types";

const STORAGE_KEY = "last-person";

/**
 * A quick-add box with a small picker for whose thing it is. The choice is
 * remembered on the device, so each person mostly never touches the picker.
 */
export function PersonQuickAdd({
  people,
  defaultPersonId,
  onAdd,
  label,
  placeholder,
  suggestions,
}: {
  people: Person[];
  /** Pre-selects a person, for example when the list is filtered to them. */
  defaultPersonId?: string | null;
  onAdd: (personId: string | null, input: string) => Promise<unknown>;
  label: string;
  placeholder: string;
  suggestions?: string[];
}) {
  const [personId, setPersonId] = useState(defaultPersonId ?? "");

  useEffect(() => {
    if (defaultPersonId) return;
    const remembered = localStorage.getItem(STORAGE_KEY);
    if (remembered && people.some((person) => person.id === remembered)) {
      setPersonId(remembered);
    }
  }, [defaultPersonId, people]);

  return (
    <QuickAdd
      onAdd={(input) => onAdd(personId || null, input)}
      label={label}
      placeholder={placeholder}
      suggestions={suggestions}
      aside={
        people.length > 0 && (
          <select
            aria-label="Who is it for"
            className="input w-auto max-w-28 shrink-0 px-2"
            value={personId}
            onChange={(event) => {
              setPersonId(event.target.value);
              localStorage.setItem(STORAGE_KEY, event.target.value);
            }}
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
