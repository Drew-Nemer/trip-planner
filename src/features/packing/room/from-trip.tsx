"use client";

import { useState, useTransition } from "react";
import { PersonQuickAdd } from "@/components/person-quick-add";
import { saved } from "@/components/save-failed";
import type { Person } from "@/lib/database.types";
import { addThings } from "../actions";
import { OfferChip } from "../ready-lists";
import { usePacking } from "../selection";
import { useRoom } from "./view-state";

/** What people mostly bring back, for one tap. */
const STARTERS = ["Souvenir", "Gift", "New clothes", "Food or drink"];

/**
 * Adds what was got on the trip. It goes only on the list for going home, so
 * it never shows as something that was left unpacked on the way there.
 */
export function FromTrip({
  people,
  got,
}: {
  people: Person[];
  /** What is on that list already, by name. */
  got: string[];
}) {
  const { spaceKey, tripId, bags } = usePacking();
  const { state } = useRoom();
  const bag = bags.find((one) => one.id === state.bag);
  const person = people.find((one) => one.id === state.who);
  // Tapped and still being saved.
  const [added, setAdded] = useState<string[]>([]);
  const [, startTransition] = useTransition();
  const add = (who: string | null, input: string) =>
    addThings(
      spaceKey,
      tripId,
      who,
      [{ bagId: bag?.id ?? null, things: input }],
      "home",
    );
  const have = [...new Set([...got, ...added])];

  function tap(who: string | null, name: string) {
    setAdded((now) => [...now, name]);
    startTransition(async () => {
      if (!(await saved(() => add(who, name)))) {
        setAdded((now) => now.filter((one) => one !== name));
      }
    });
  }

  return (
    <PersonQuickAdd
      people={people}
      defaultPersonId={person?.id ?? bag?.person_id ?? null}
      leads
      onAdd={add}
      label="Add something you got on the trip"
      placeholder="Ceramic mug…"
      below={(who) => (
        <>
          <p className="-mt-2 text-sm text-muted-foreground">
            It goes only on the list for going home.
          </p>
          <ul aria-live="polite" className="flex flex-wrap gap-2">
            {[...have, ...STARTERS.filter((name) => !have.includes(name))].map(
              (name) => (
                <li key={name}>
                  <OfferChip
                    name={name}
                    have={have.includes(name)}
                    onAdd={() => tap(who, name)}
                  />
                </li>
              ),
            )}
          </ul>
        </>
      )}
    />
  );
}
