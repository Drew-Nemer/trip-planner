import type { ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import type { Activity, Person } from "@/lib/database.types";
import { formatShortDay } from "@/lib/dates";
import type { ActionResult } from "@/lib/forms";
import type { OutfitView } from "./queries";

export function OutfitForm({
  action,
  outfit,
  people,
  activities,
  footer,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  outfit: OutfitView;
  people: Person[];
  /** Every plan on the trip, to choose where the outfit is worn. */
  activities: Activity[];
  footer?: ReactNode;
}) {
  const worn = new Set(outfit.plans.map((plan) => plan.id));

  return (
    <ActionForm
      action={action}
      submitLabel="Save"
      footer={footer}
      className="space-y-4"
    >
      <div className="grid grid-cols-[1fr_8rem] gap-3">
        <Field label="Outfit name">
          <input
            name="name"
            className="input"
            required
            maxLength={80}
            defaultValue={outfit.name}
          />
        </Field>
        <Field label="Whose">
          <select
            name="person_id"
            className="input"
            defaultValue={outfit.person_id ?? ""}
          >
            <option value="">Anyone</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <fieldset>
        <legend className="field-label">Wearing it for</legend>
        {activities.length === 0 ? (
          <p className="text-sm text-muted">
            Add plans on the Plan tab and they will show up here.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {activities.map((activity) => (
              <label
                key={activity.id}
                className="chip cursor-pointer has-checked:border-pine has-checked:bg-pine has-checked:text-white"
              >
                <input
                  type="checkbox"
                  name="plans"
                  value={activity.id}
                  defaultChecked={worn.has(activity.id)}
                  className="sr-only"
                />
                <span className="opacity-70">
                  {formatShortDay(activity.day).split(",")[0]}
                </span>
                {activity.title}
              </label>
            ))}
          </div>
        )}
      </fieldset>

      <Field label="Hair, makeup and styling" hint="optional">
        <textarea
          name="styling"
          className="input"
          rows={2}
          maxLength={500}
          defaultValue={outfit.styling ?? ""}
          placeholder="Half-up, red lip, gold jewelry"
        />
      </Field>
      <Field label="Inspo links" hint="TikTok, Pinterest, anywhere">
        <textarea
          name="inspo"
          className="input"
          rows={2}
          maxLength={2000}
          inputMode="url"
          defaultValue={outfit.inspo ?? ""}
          placeholder="Paste links, one per line"
        />
      </Field>
      <Field label="Notes" hint="optional">
        <textarea
          name="notes"
          className="input"
          rows={2}
          maxLength={2000}
          defaultValue={outfit.notes ?? ""}
        />
      </Field>
    </ActionForm>
  );
}
