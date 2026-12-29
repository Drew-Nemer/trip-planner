"use client";

import { ArrowLeft, ChevronRight, Gift } from "lucide-react";
import { useState } from "react";
import { AddAnything } from "@/features/add-plan/add-anything";
import { AddButton } from "@/features/navigation/add-button";
import type { Person } from "@/lib/database.types";
import { addPackingItems, addToBag } from "../actions";
import { PackingAdd } from "../packing-add";
import { usePacking } from "../selection";
import { FromTrip } from "./from-trip";
import { useBegun } from "./use-begun";
import { useRoom } from "./view-state";

const LONG_NAME = 14;

type Adding = {
  people: Person[];
  /** How long the trip is, for the amounts in the ready-made lists. */
  days: number;
};

/**
 * The one button that adds. Before the trip it opens the panel every page has.
 * Once the trip has begun, things may also have been got there, which that
 * panel does not know about. While a bag is open, what is added is meant for
 * that bag and waits on its shelf; otherwise it lands on the quilt.
 */
export function AddItem({
  starts,
  got,
  ...adding
}: Adding & {
  /** The trip's first day. */
  starts: string;
  /** The names of what was got on the trip so far. */
  got: string[];
}) {
  const { bags, leg } = usePacking();
  const { state } = useRoom();
  const begun = useBegun(starts);
  const bag = bags.find((one) => one.id === state.bag);
  if (leg === "out" && !begun) {
    const person = adding.people.find((one) => one.id === state.who);
    return (
      <AddAnything
        page="packing"
        who={person?.id ?? bag?.person_id ?? undefined}
        bag={bag?.id}
      />
    );
  }
  // On a computer the button says all of this, so a long name stays out of it.
  const where =
    bag && bag.name.length > LONG_NAME ? "this bag" : (bag?.name ?? "");
  return (
    <span data-tour="packing-add" className="inline-flex">
      <AddButton title={bag ? `Add to ${where}` : "Add things"}>
        {leg === "home" ? (
          // What came along is on this list already, so what is added now was
          // got on the trip.
          <FromTrip people={adding.people} got={got} />
        ) : (
          <WayThere {...adding} got={got} />
        )}
      </AddButton>
    </span>
  );
}

/** Adding for the way there, with a way into what was got on the trip. */
function WayThere({ got, ...adding }: Adding & { got: string[] }) {
  const [fromTrip, setFromTrip] = useState(false);
  if (fromTrip) {
    return (
      <div className="space-y-3">
        <button
          type="button"
          className="-ml-2 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-2 font-semibold hover:bg-foreground/5"
          onClick={() => setFromTrip(false)}
        >
          <ArrowLeft className="size-4" aria-hidden />
          <span className="sr-only">Back from</span>
          Got on the trip
        </button>
        <FromTrip people={adding.people} got={got} />
      </div>
    );
  }
  return (
    <>
      <button
        type="button"
        className="-mt-2 mb-3 flex min-h-11 w-full cursor-pointer items-center gap-2.5 text-left font-semibold hover:bg-foreground/5"
        onClick={() => setFromTrip(true)}
      >
        <Gift className="size-[18px] shrink-0 text-brand" aria-hidden />
        <span className="min-w-0 flex-1">
          Got something on the trip?
          {got.length > 0 && (
            <span className="font-normal text-muted-foreground">
              {" "}
              {got.length} so far
            </span>
          )}
        </span>
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      </button>
      <AddThings {...adding} />
    </>
  );
}

/** What is in the panel, for whoever and whichever bag is being looked at. */
export function AddThings({
  people,
  days,
  opensOn,
}: Adding & {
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
      // A bag that is coming is not also a thing to put in a bag.
      listed={[
        ...items.map((item) => item.name),
        ...bags.flatMap(({ name, kind }) =>
          kind === "toiletry" ? [name, "Toiletry bag"] : name,
        ),
      ]}
      opensOn={opensOn ?? (bag?.kind === "toiletry" ? "toiletries" : undefined)}
      onAdd={(who, input) =>
        bag
          ? addToBag(spaceKey, tripId, who, bag.id, input)
          : addPackingItems(spaceKey, tripId, who, input)
      }
    />
  );
}
