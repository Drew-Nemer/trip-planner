"use client";

import { useState } from "react";
import type { Person } from "@/lib/database.types";
import type { BagOnTrip } from "../bags";
import { TripBagPanel } from "../change-bag";

/** Lies over the bag's name in the strip: a tap on it opens the bag's panel. */
export function BagName({ bag, people }: { bag: BagOnTrip; people: Person[] }) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={`Change ${bag.name}`}
        className="size-full cursor-pointer rounded-xl hover:bg-foreground/5 active:bg-foreground/5"
        onClick={() => setOpen(true)}
      />
      <TripBagPanel
        bag={bag}
        people={people}
        isOpen={isOpen}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
