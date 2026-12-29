"use client";

import type { ReactNode } from "react";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import type { Trip } from "@/lib/database.types";
import { restoreTripDates, updateTrip } from "./actions";
import { TripForm } from "./trip-form";

/**
 * A trip's name, days and notes. Fewer days save like anything else, and when
 * that leaves plans outside the trip it says so and can give the days back.
 */
export function EditTrip({
  spaceKey,
  trip,
  footer,
}: {
  spaceKey: string;
  trip: Trip;
  footer: ReactNode;
}) {
  const { id, start_date, end_date } = trip;
  return (
    <TripForm
      trip={trip}
      submitLabel="Save"
      footer={footer}
      action={async (formData) => {
        const result = await updateTrip(spaceKey, id, formData);
        const count = "leftOut" in result ? result.leftOut : 0;
        if (count > 0) {
          toast(
            count === 1
              ? "1 plan is now outside the trip"
              : `${count} plans are now outside the trip`,
            {
              action: {
                label: "Undo",
                onClick: () =>
                  saved(() =>
                    restoreTripDates(spaceKey, id, { start_date, end_date }),
                  ),
              },
            },
          );
        }
        return result;
      }}
    />
  );
}
