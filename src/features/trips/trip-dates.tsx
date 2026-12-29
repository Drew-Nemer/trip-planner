"use client";

import { useRef } from "react";
import { Field } from "@/components/field";

/**
 * The first and last day of a trip. The last day follows the first until it
 * is picked, so the phone opens it on the right month instead of on today,
 * and a trip can't be sent off ending before it starts.
 */
export function TripDates({ from, to }: { from?: string; to?: string }) {
  const last = useRef<HTMLInputElement>(null);
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field label="From">
        <input
          type="date"
          name="start_date"
          className="input"
          required
          defaultValue={from}
          onChange={(event) => {
            const first = event.target.value;
            const input = last.current;
            if (!input || !first) return;
            input.min = first;
            if (input.value < first) input.value = first;
          }}
        />
      </Field>
      <Field label="To">
        <input
          ref={last}
          type="date"
          name="end_date"
          className="input"
          required
          min={from}
          defaultValue={to}
        />
      </Field>
    </div>
  );
}
