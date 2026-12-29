import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import type { ActionResult } from "@/lib/forms";

/** "Where to first?": as little as a trip can start from. */
export function TripStep({
  onStart,
}: {
  onStart: (formData: FormData) => Promise<ActionResult>;
}) {
  return (
    <ActionForm
      action={onStart}
      submitLabel="Start"
      docked
      className="space-y-4"
    >
      <Field label="Where">
        <input
          name="place"
          className="input"
          required
          maxLength={120}
          placeholder="Stowe, VT"
          autoComplete="off"
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="From">
          <input type="date" name="start_date" className="input" required />
        </Field>
        <Field label="To">
          <input type="date" name="end_date" className="input" required />
        </Field>
      </div>
    </ActionForm>
  );
}
