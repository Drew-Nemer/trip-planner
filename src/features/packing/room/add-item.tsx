"use client";

import { AddButton } from "@/features/navigation/add-button";
import type { Person } from "@/lib/database.types";
import { addPackingItems, addToBag } from "../actions";
import { PackingAdd } from "../packing-add";
import { usePacking } from "../selection";
import { useRoom } from "./view-state";

const LONG_NAME = 14;

/**
 * The one button that adds. While a bag is open, what is added is meant for
 * that bag and waits on its shelf; otherwise it lands on the quilt.
 */
export function AddItem({ people, days }: { people: Person[]; days: number }) {
  const { bags } = usePacking();
  const { state } = useRoom();
  const bag = bags.find((one) => one.id === state.bag);
  // On a computer the button says all of this, so a long name stays out of it.
  const where =
    bag && bag.name.length > LONG_NAME ? "this bag" : (bag?.name ?? "");
  return (
    <span data-tour="packing-add" className="inline-flex">
      <AddButton adds="Item" title={bag ? `Add to ${where}` : "Add things"}>
        <AddThings people={people} days={days} />
      </AddButton>
    </span>
  );
}

/** What is in the panel, for whoever and whichever bag is being looked at. */
export function AddThings({
  people,
  days,
  opensOn,
}: {
  people: Person[];
  days: number;
  /** The ready-made list to start on, by its key. */
  opensOn?: string;
}) {
  const { spaceKey, tripId, items, bags } = usePacking();
  const { state } = useRoom();
  const bag = bags.find((one) => one.id === state.bag);
  const person = people.find((one) => one.id === state.who);
  return (
    <PackingAdd
      people={people}
      defaultPersonId={person?.id ?? bag?.person_id ?? null}
      days={days}
      listed={items.map((item) => item.name.toLowerCase())}
      opensOn={opensOn}
      onAdd={(who, input) =>
        bag
          ? addToBag(spaceKey, tripId, who, bag.id, input)
          : addPackingItems(spaceKey, tripId, who, input)
      }
    />
  );
}
