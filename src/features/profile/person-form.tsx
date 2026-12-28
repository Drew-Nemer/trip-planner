import type { ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import type { Person } from "@/lib/database.types";
import type { ActionResult } from "@/lib/forms";
import { EARLIEST_BIRTH_YEAR, SEX_CHOICES } from "./details";
import { SegChoice } from "./seg-choice";

/** The line under a field that says what the detail is for. */
function UsedFor({ children }: { children: ReactNode }) {
  return <p className="mt-1.5 text-[13px] text-muted-foreground">{children}</p>;
}

/**
 * A person's name and their optional details. Only the name is needed. Each
 * optional detail says what it is for, and leaving it empty changes nothing.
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
      className="space-y-5"
    >
      {/* One wrapper, because the form's own spacing does not reach fields
          inside its locking fieldset. */}
      <div className="space-y-5">
        <div>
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
          <UsedFor>Shown on their things, outfits and to-dos.</UsedFor>
        </div>

        <div>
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
          <UsedFor>
            For packing suggestions that fit an age, such as a child’s things. A
            year is kept instead of an age, so it stays right.
          </UsedFor>
        </div>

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
          <UsedFor>For a figure and packing suggestions that fit.</UsedFor>
        </div>
      </div>
    </ActionForm>
  );
}
