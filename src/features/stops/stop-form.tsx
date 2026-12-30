"use client";

import type { ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import type { Stop } from "@/lib/database.types";
import { type StopSaved, undoStop } from "./actions";
import { longerWords } from "./route";

/**
 * A stop's place and the day they arrive. A day outside the trip makes the
 * trip longer, which is said out loud, with a way back.
 */
export function StopForm({
  spaceKey,
  tripId,
  action,
  stop,
  arriveOn,
  submitLabel,
  footer,
}: {
  spaceKey: string;
  tripId: string;
  action: (formData: FormData) => Promise<StopSaved>;
  stop?: Stop;
  /** The arrival day to suggest for a new stop. */
  arriveOn?: string;
  submitLabel: string;
  footer?: ReactNode;
}) {
  const save = async (formData: FormData) => {
    const result = await action(formData);
    if (!result.ok || !result.longer) return result;
    const { longer, stop: changed } = result;
    toast(longerWords(longer), {
      action: {
        label: "Undo",
        onClick: () =>
          saved(() => undoStop(spaceKey, tripId, { longer, stop: changed })),
      },
    });
    return result;
  };
  return (
    <ActionForm
      action={save}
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
