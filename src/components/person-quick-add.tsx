"use client";

import { type ReactNode, useEffect, useState } from "react";
import { QuickAdd } from "@/components/quick-add";
import { EACH_PERSON } from "@/features/spaces/by-person";
import type { Person } from "@/lib/database.types";

const STORAGE_KEY = "last-person";

/**
 * A quick-add box with a small picker for whose thing it is. The choice is
 * remembered on the device, so each person mostly never touches the picker.
 */
export function PersonQuickAdd({
  people,
  defaultPersonId,
  unowned = "Shared",
  offerEach = false,
  onAdd,
  label,
  placeholder,
  suggestions,
  suggest,
  inside,
  below,
}: {
  people: Person[];
  /** Pre-selects a person, for example when the list is filtered to them. */
  defaultPersonId?: string | null;
  /** What the picker calls a thing that belongs to nobody in particular. */
  unowned?: string;
  /** Offers "Each of us", which hands `onAdd` the value `EACH_PERSON`. */
  offerEach?: boolean;
  onAdd: (personId: string | null, input: string) => Promise<unknown>;
  label: string;
  placeholder: string;
  suggestions?: string[];
  /** Guesses for the piece being typed, shown as chips under the box. */
  suggest?: (typed: string) => string[];
  /** A round button at the end of the empty box, told the same as `below`. */
  inside?: (personId: string | null) => ReactNode;
  /** Shown under the box, and told whose things are being added. */
  below?: (personId: string | null) => ReactNode;
}) {
  const [personId, setPersonId] = useState(defaultPersonId ?? "");
  const each = offerEach && people.length > 1;

  useEffect(() => {
    if (defaultPersonId) return;
    const remembered = localStorage.getItem(STORAGE_KEY);
    if (
      people.some((person) => person.id === remembered) ||
      (each && remembered === EACH_PERSON)
    ) {
      setPersonId(remembered ?? "");
    }
  }, [defaultPersonId, people, each]);

  const box = (
    <QuickAdd
      onAdd={(input) => onAdd(personId || null, input)}
      label={label}
      placeholder={placeholder}
      suggestions={suggestions}
      suggest={suggest}
      inside={inside?.(personId || null)}
      aside={
        people.length > 0 && (
          <select
            aria-label="Who is it for"
            className="input w-auto max-w-32 shrink-0 px-2"
            value={personId}
            onChange={(event) => {
              setPersonId(event.target.value);
              localStorage.setItem(STORAGE_KEY, event.target.value);
            }}
          >
            <option value="">{unowned}</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
            {each && <option value={EACH_PERSON}>Each of us</option>}
          </select>
        )
      }
    />
  );
  if (!below) return box;
  return (
    <div className="space-y-2">
      {box}
      {below(personId || null)}
    </div>
  );
}
