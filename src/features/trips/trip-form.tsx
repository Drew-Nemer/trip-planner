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
  trip: Trip;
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
          defaultValue={trip.name}
          placeholder="Vermont weekend"
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="From">
          {/* Keyed by its day, because adding a stop can move it meanwhile. */}
          <input
            key={trip?.start_date}
            type="date"
            name="start_date"
            className="input"
            required
            defaultValue={trip.start_date}
          />
        </Field>
        <Field label="To">
          <input
            key={trip?.end_date}
            type="date"
            name="end_date"
            className="input"
            required
            defaultValue={trip.end_date}
          />
        </Field>
      </div>
      <label className="flex items-center justify-between gap-3">
        <span className="field-label mb-0">Time to get ready</span>
        <span className="relative shrink-0">
          <input
            type="number"
            name="get_ready_minutes"
            className="input w-24 pr-12 text-right [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
            min={0}
            max={240}
            step={5}
            inputMode="numeric"
            defaultValue={trip.get_ready_minutes}
          />
          <span className="pointer-events-none absolute inset-y-0 right-3.5 grid place-items-center text-muted-foreground">
            min
          </span>
        </span>
      </label>
      <Field label="Notes" hint="optional">
        <textarea
          name="notes"
          className="input"
          rows={2}
          maxLength={2000}
          defaultValue={trip.notes ?? ""}
        />
      </Field>
    </ActionForm>
  );
}
