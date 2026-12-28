import type { ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import type { Stop } from "@/lib/database.types";
import type { ActionResult } from "@/lib/forms";

export function StopForm({
  action,
  stop,
  arriveOn,
  submitLabel,
  footer,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  stop?: Stop;
  /** The arrival day to suggest for a new stop. */
  arriveOn?: string;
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
      <Field label="Where">
        <input
          name="place"
          className="input"
          required
          maxLength={120}
          defaultValue={stop?.place}
          placeholder="Barcelona, Spain"
        />
      </Field>
      <Field label="Arriving" hint="it lasts until the next stop">
        <input
          type="date"
          name="arrive_on"
          className="input"
          required
          defaultValue={stop?.arrive_on ?? arriveOn}
        />
      </Field>
    </ActionForm>
  );
}
