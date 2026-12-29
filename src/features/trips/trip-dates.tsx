"use client";

import { useRef } from "react";
import { Field } from "@/components/field";
import type { Trip } from "@/lib/database.types";

/**
 * A trip's first and last day. The last day comes along when the first one is
 * picked, so its calendar opens in the right month and never ends too early.
 * Each is keyed by its day, because adding a stop can move it meanwhile.
 */
export function TripDates({ trip }: { trip: Trip }) {
  const last = useRef<HTMLInputElement>(null);
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field label="From">
        <input
          key={trip.start_date}
          type="date"
          name="start_date"
          className="input"
          required
          defaultValue={trip.start_date}
          onChange={({ target }) => {
            if (last.current && last.current.value < target.value) {
              last.current.value = target.value;
            }
          }}
        />
      </Field>
      <Field label="To">
        <input
          key={trip.end_date}
          ref={last}
          type="date"
          name="end_date"
          className="input"
          required
          defaultValue={trip.end_date}
        />
      </Field>
    </div>
  );
}
