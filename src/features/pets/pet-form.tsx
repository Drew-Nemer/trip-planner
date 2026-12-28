import type { ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import type { Pet } from "@/lib/database.types";
import type { ActionResult } from "@/lib/forms";
import { careNotes } from "./care";
import { PET_KIND_VALUES, PET_KINDS } from "./kinds";

const NOTES = [
  {
    name: "feeding",
    label: "Feeding",
    placeholder: "Half a cup of dry food, morning and night",
  },
  {
    name: "medication",
    label: "Medication",
    placeholder: "One tablet in her dinner",
  },
  { name: "vet", label: "Vet", placeholder: "Name and phone number" },
  {
    name: "notes",
    label: "Good to know",
    placeholder: "Hides under the bed. Never let her outside.",
  },
] as const;

/**
 * A pet needs only a name and a kind. The care notes are for a sitter and
 * can be filled in whenever; they are kept for every trip after.
 */
export function PetForm({
  action,
  pet,
  notesOpen = false,
  footer,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  /** Left out when adding a new pet. */
  pet?: Pet;
  /** Opens on the care notes, for when those are what was asked for. */
  notesOpen?: boolean;
  footer?: ReactNode;
}) {
  return (
    <ActionForm
      action={action}
      submitLabel={pet ? "Save" : "Add"}
      footer={footer}
      className="space-y-4"
    >
      <Field label="Name">
        <input
          name="name"
          className="input"
          required
          maxLength={40}
          defaultValue={pet?.name}
        />
      </Field>

      <fieldset>
        <legend className="field-label">Kind</legend>
        <div className="flex flex-wrap gap-2">
          {PET_KIND_VALUES.map((value) => {
            const { label, icon: Icon } = PET_KINDS[value];
            return (
              <label
                key={value}
                className="chip cursor-pointer has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground"
              >
                <input
                  type="radio"
                  name="kind"
                  value={value}
                  defaultChecked={(pet?.kind ?? "cat") === value}
                  className="sr-only"
                />
                <Icon className="size-4" aria-hidden /> {label}
              </label>
            );
          })}
        </div>
      </fieldset>

      {!pet && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            name="starter"
            defaultChecked
            className="size-5 shrink-0 accent-[var(--brand)]"
          />
          Start with the usual things for this animal
        </label>
      )}

      <details
        open={notesOpen || (pet ? careNotes(pet).length > 0 : false)}
        className="rounded-xl border border-border"
      >
        <summary className="cursor-pointer px-3.5 py-3 text-sm font-medium text-muted-foreground">
          Care notes for a sitter
        </summary>
        <div className="space-y-4 px-3.5 pb-4">
          {NOTES.map(({ name, label, placeholder }) => (
            <Field key={name} label={label}>
              <textarea
                name={name}
                className="input"
                rows={2}
                maxLength={1000}
                defaultValue={pet?.[name] ?? ""}
                placeholder={placeholder}
              />
            </Field>
          ))}
        </div>
      </details>
    </ActionForm>
  );
}
