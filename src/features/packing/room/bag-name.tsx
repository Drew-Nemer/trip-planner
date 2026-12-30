"use client";

import { useState } from "react";
import type { Person } from "@/lib/database.types";
import type { BagOnTrip } from "../bags";
import { TripBagPanel } from "../change-bag";

/**
 * Lies over the bag's name in the strip, on a phone over whose it is as well: a
 * tap there opens the bag's panel. The trip's menu is on the page of all bags.
 */
export function BagName({ bag, people }: { bag: BagOnTrip; people: Person[] }) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={`Change ${bag.name}`}
        className="absolute inset-x-0 top-0 h-13.5 cursor-pointer rounded-xl hover:bg-foreground/5 active:bg-foreground/5 md:h-full"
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
