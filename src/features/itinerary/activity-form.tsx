import type { ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import type { Activity } from "@/lib/database.types";
import type { ActionResult } from "@/lib/forms";
import {
  ACTIVITY_CATEGORIES,
  ACTIVITY_CATEGORY_VALUES,
  ACTIVITY_STATUS_VALUES,
  ACTIVITY_STATUSES,
} from "./categories";

/** A label that reads differently while "Stay" is the kind selected. */
function StayAware({ plan, stay }: { plan: string; stay: string }) {
  return (
    <>
      <span className="group-has-[input[value=lodging]:checked]:hidden">
        {plan}
      </span>
      <span className="hidden group-has-[input[value=lodging]:checked]:inline">
        {stay}
      </span>
    </>
  );
}

/**
 * The full form for a plan. Only the name and day are required; everything
 * else can be filled in whenever it is known.
 */
export function ActivityForm({
  action,
  activity,
  day,
  footer,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  activity?: Activity;
  /** The day a new plan starts on. */
  day?: string;
  footer?: ReactNode;
}) {
  const hasDetails = Boolean(
    activity &&
      (activity.url ||
        activity.phone ||
        activity.cost !== null ||
        activity.notes),
  );

  return (
    // `group` lets the check-out fields show only while "Stay" is selected.
    <ActionForm
      action={action}
      submitLabel="Save"
      footer={footer}
      className="group space-y-4"
    >
      <Field label="What">
        <input
          name="title"
          className="input"
          required
          maxLength={120}
          defaultValue={activity?.title}
          placeholder="Dinner, place to be decided"
        />
      </Field>

      <fieldset>
        <legend className="field-label">Kind</legend>
        <div className="flex flex-wrap gap-2">
          {ACTIVITY_CATEGORY_VALUES.map((value) => {
            const { label, icon: Icon } = ACTIVITY_CATEGORIES[value];
            return (
              <label
                key={value}
                className="chip cursor-pointer has-checked:border-pine has-checked:bg-pine has-checked:text-white"
              >
                <input
                  type="radio"
                  name="category"
                  value={value}
                  defaultChecked={(activity?.category ?? "activity") === value}
                  className="sr-only"
                />
                <Icon className="size-4" /> {label}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Day" className="col-span-2">
          <input
            type="date"
            name="day"
            className="input"
            required
            defaultValue={activity?.day ?? day}
          />
        </Field>
        <Field
          label={<StayAware plan="Starts" stay="Check-in time" />}
          hint="optional"
        >
          <input
            type="time"
            name="start_time"
            className="input"
            defaultValue={activity?.start_time?.slice(0, 5) ?? ""}
          />
        </Field>
        <Field
          label={<StayAware plan="Ends" stay="Check-out time" />}
          hint="optional"
        >
          <input
            type="time"
            name="end_time"
            className="input"
            defaultValue={activity?.end_time?.slice(0, 5) ?? ""}
          />
        </Field>
        <Field
          label="Check-out day"
          className="col-span-2 hidden group-has-[input[value=lodging]:checked]:block"
        >
          <input
            type="date"
            name="end_day"
            className="input"
            defaultValue={activity?.end_day ?? ""}
          />
        </Field>
      </div>

      <Field label="Where" hint="optional">
        <input
          name="location"
          className="input"
          maxLength={300}
          defaultValue={activity?.location ?? ""}
          placeholder="Name or address"
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Status">
          <select
            name="status"
            className="input"
            defaultValue={activity?.status ?? "planned"}
          >
            {ACTIVITY_STATUS_VALUES.map((value) => (
              <option key={value} value={value}>
                {ACTIVITY_STATUSES[value]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Confirmation #" hint="optional">
          <input
            name="confirmation"
            className="input"
            maxLength={80}
            autoCapitalize="characters"
            defaultValue={activity?.confirmation ?? ""}
          />
        </Field>
      </div>

      <details open={hasDetails} className="rounded-xl border border-line">
        <summary className="cursor-pointer px-3.5 py-3 text-sm font-medium text-muted-foreground">
          Link, phone, cost and notes
        </summary>
        <div className="space-y-4 px-3.5 pb-4">
          <Field label="Website">
            <input
              name="url"
              className="input"
              inputMode="url"
              maxLength={500}
              defaultValue={activity?.url ?? ""}
              placeholder="Booking or menu link"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Phone">
              <input
                type="tel"
                name="phone"
                className="input"
                maxLength={40}
                defaultValue={activity?.phone ?? ""}
              />
            </Field>
            <Field label="Cost">
              <input
                name="cost"
                className="input"
                inputMode="decimal"
                defaultValue={activity?.cost ?? ""}
                placeholder="0.00"
              />
            </Field>
          </div>
          <Field label="Notes">
            <textarea
              name="notes"
              className="input"
              rows={3}
              maxLength={2000}
              defaultValue={activity?.notes ?? ""}
            />
          </Field>
        </div>
      </details>
    </ActionForm>
  );
}
