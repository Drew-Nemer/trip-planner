"use client";

import { ConfirmButton } from "@/components/confirm-button";
import { toast } from "@/components/kit/toast-store";
import { deleteTrip } from "./actions";

/** Deletes a trip, or says why it is still there. */
export function DeleteTrip({
  spaceKey,
  tripId,
}: {
  spaceKey: string;
  tripId: string;
}) {
  return (
    <ConfirmButton
      action={async () => {
        // Once it is gone the list of trips opens, and nothing comes back.
        const { error } = await deleteTrip(spaceKey, tripId);
        toast(error, { tone: "problem" });
      }}
      confirmLabel="Delete everything in it"
      pendingLabel="Deleting…"
      careful
    >
      Delete trip
    </ConfirmButton>
  );
}
