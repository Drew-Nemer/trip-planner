import type { ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import type { Person } from "@/lib/database.types";
import type { ActionResult } from "@/lib/forms";
import { EARLIEST_BIRTH_YEAR, SEX_CHOICES } from "./details";
import { SegChoice } from "./seg-choice";

/**
 * A person's name and their optional details. Only the name is needed, and
 * leaving the rest empty changes nothing.
 */
export function PersonForm({
  action,
  person,
  footer,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  person: Person;
  footer?: ReactNode;
}) {
  return (
    <ActionForm
      action={action}
      submitLabel="Save"
      footer={footer}
      className="space-y-4"
    >
      <Field label="First name">
        <input
          name="name"
          className="input"
          required
          maxLength={40}
          defaultValue={person.name}
          autoComplete="off"
        />
      </Field>
      <Field label="Year of birth" hint="optional">
        <input
          name="birth_year"
          className="input max-w-36"
          type="number"
          inputMode="numeric"
          min={EARLIEST_BIRTH_YEAR}
          step={1}
          placeholder="1992"
          defaultValue={person.birth_year ?? ""}
          autoComplete="off"
        />
      </Field>
      <div>
        <span className="field-label">
          Sex<span className="font-normal opacity-80"> · optional</span>
        </span>
        <SegChoice
          name="sex"
          legend="Sex"
          options={SEX_CHOICES}
          defaultValue={person.sex ?? ""}
        />
        <p className="mt-2 text-[13px] text-muted-foreground">
          Year and sex are kept for packing suggestions. Nothing uses them yet.
        </p>
      </div>
    </ActionForm>
  );
}
