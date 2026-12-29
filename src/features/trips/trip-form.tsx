import type { ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import type { Trip } from "@/lib/database.types";
import type { ActionResult } from "@/lib/forms";

export function TripForm({
  action,
  trip,
  submitLabel,
  footer,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  trip?: Trip;
  submitLabel: string;
  footer?: ReactNode;
}) {
  return (
    <ActionForm
      action={action}
      submitLabel={submitLabel}
      footer={footer}
      className="space-y-4"
    >
      <Field label="Trip name">
        <input
          name="name"
          className="input"
          required
          maxLength={80}
          defaultValue={trip?.name}
          placeholder="Vermont weekend"
        />
      </Field>
      {!trip && (
        <Field label="Where" hint="optional, add more stops later">
          <input
            name="place"
            className="input"
            maxLength={120}
            placeholder="Stowe, VT"
          />
        </Field>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="From">
          {/* Keyed by its day, because adding a stop can move it meanwhile. */}
          <input
            key={trip?.start_date}
            type="date"
            name="start_date"
            className="input"
            required
            defaultValue={trip?.start_date}
          />
        </Field>
        <Field label="To">
          <input
            key={trip?.end_date}
            type="date"
            name="end_date"
            className="input"
            required
            defaultValue={trip?.end_date}
          />
        </Field>
      </div>
      {trip && (
        <Field
          label="Getting ready takes"
          hint="minutes, for “get ready from” times"
        >
          <input
            type="number"
            name="get_ready_minutes"
            className="input"
            min={0}
            max={240}
            step={5}
            inputMode="numeric"
            defaultValue={trip.get_ready_minutes}
          />
        </Field>
      )}
      <Field label="Notes" hint="optional">
        <textarea
          name="notes"
          className="input"
          rows={3}
          maxLength={2000}
          defaultValue={trip?.notes ?? ""}
        />
      </Field>
    </ActionForm>
  );
}
