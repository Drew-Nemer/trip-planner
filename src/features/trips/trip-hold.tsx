"use client";

import { type ReactNode, useState } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { usePressAndHold } from "@/components/kit/motion/gestures";
import { SheetPanel } from "@/components/sheet";
import type { Trip } from "@/lib/database.types";
import { deleteTrip, updateTrip } from "./actions";
import { TripForm } from "./trip-form";

/**
 * Press and hold a trip to rename it, move it or delete it without opening
 * it first. A shortcut only: the same is under Trip settings in its menu.
 */
export function HoldTrip({
  spaceKey,
  trip,
  className,
  children,
}: {
  spaceKey: string;
  trip: Trip;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { handlers } = usePressAndHold(() => setOpen(true));
  return (
    <>
      <div
        className={`touch-manipulation select-none [-webkit-touch-callout:none] ${className ?? ""}`}
        {...handlers}
      >
        {children}
      </div>
      {open && (
        <SheetPanel title={trip.name} onClose={() => setOpen(false)}>
          <TripForm
            action={updateTrip.bind(null, spaceKey, trip.id)}
            trip={trip}
            submitLabel="Save"
            footer={
              <ConfirmButton
                action={deleteTrip.bind(null, spaceKey, trip.id)}
                confirmLabel="Delete everything in it"
                pendingLabel="Deleting…"
                careful
              >
                Delete trip
              </ConfirmButton>
            }
          />
        </SheetPanel>
      )}
    </>
  );
}
