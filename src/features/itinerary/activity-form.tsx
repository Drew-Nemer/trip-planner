import type { ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import { TRAVEL_MODE_VALUES, TRAVEL_MODES } from "@/features/travel/modes";
import type { Activity, TravelMode } from "@/lib/database.types";
import type { ActionResult } from "@/lib/forms";
import {
  ACTIVITY_CATEGORIES,
  ACTIVITY_CATEGORY_VALUES,
  ACTIVITY_STATUS_VALUES,
  ACTIVITY_STATUSES,
} from "./categories";

/** A label that reads differently while "Stay" or "Travel" is the kind selected. */
function KindAware({
  plan,
  stay,
  travel,
}: {
  plan: string;
  stay: string;
  travel: string;
}) {
  return (
    <>
      <span className="group-has-[input[value=lodging]:checked]:hidden group-has-[input[value=travel]:checked]:hidden">
        {plan}
      </span>
      <span className="hidden group-has-[input[value=lodging]:checked]:inline">
        {stay}
      </span>
      <span className="hidden group-has-[input[value=travel]:checked]:inline">
        {travel}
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
  start,
  tripMode = "drive",
  footer,
  onSaved,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  activity?: Activity;
  /** The day a new plan starts on. */
  day?: string;
  /** What is already known about a new plan. */
  start?: Partial<
    Pick<
      Activity,
      "title" | "category" | "status" | "start_time" | "end_time" | "end_day"
    >
  >;
  /** How the travellers usually get around on this trip. */
  tripMode?: TravelMode;
  footer?: ReactNode;
  /** What comes after saving, in place of closing the sheet it is in. */
  onSaved?: () => void;
}) {
  const known = activity ?? start;
  const hasJourney = Boolean(
    activity &&
      (activity.travel_mode ||
        activity.travel_minutes !== null ||
        activity.spare_minutes !== null ||
        activity.leave_at ||
        activity.entry),
  );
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
      onSaved={onSaved}
      className="group space-y-4"
    >
      <Field label="What">
        <input
          name="title"
          className="input"
          required
          maxLength={120}
          defaultValue={known?.title}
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
                  defaultChecked={(known?.category ?? "activity") === value}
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
          label={
            <KindAware plan="Starts" stay="Check-in time" travel="Departs" />
          }
          hint="optional"
        >
          <input
            type="time"
            name="start_time"
            className="input"
            defaultValue={known?.start_time?.slice(0, 5) ?? ""}
          />
        </Field>
        <Field
          label={
            <KindAware plan="Ends" stay="Check-out time" travel="Arrives" />
          }
          hint="optional"
        >
          <input
            type="time"
            name="end_time"
            className="input"
            defaultValue={known?.end_time?.slice(0, 5) ?? ""}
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
            defaultValue={known?.end_day ?? ""}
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
            defaultValue={known?.status ?? "planned"}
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

      <details open={hasJourney} className="rounded-xl border border-line">
        <summary className="cursor-pointer px-3.5 py-3 text-sm font-medium text-muted-foreground">
          Getting there and getting in
        </summary>
        <div className="space-y-4 px-3.5 pb-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="How you get there" className="col-span-2">
              <select
                name="travel_mode"
                className="input"
                defaultValue={activity?.travel_mode ?? ""}
              >
                <option value="">
                  The usual way ({TRAVEL_MODES[tripMode].label.toLowerCase()})
                </option>
                {TRAVEL_MODE_VALUES.map((value) => (
                  <option key={value} value={value}>
                    {TRAVEL_MODES[value].label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="It takes" hint="minutes">
              <input
                type="number"
                name="travel_minutes"
                className="input"
                inputMode="numeric"
                min={0}
                max={1440}
                defaultValue={activity?.travel_minutes ?? ""}
                placeholder="30"
              />
            </Field>
            <Field label="Time to spare" hint="minutes">
              <input
                type="number"
                name="spare_minutes"
                className="input"
                inputMode="numeric"
                min={0}
                max={720}
                defaultValue={activity?.spare_minutes ?? ""}
                placeholder="As usual"
              />
            </Field>
            <Field label="Leave at" className="col-span-2">
              <input
                type="time"
                name="leave_at"
                className="input"
                defaultValue={activity?.leave_at?.slice(0, 5) ?? ""}
              />
            </Field>
          </div>
          <p className="as-typed text-sm text-muted-foreground">
            What you fill in here stays as you set it. Left blank, a drive or a
            walk gets an estimate without live traffic, with time to spare to
            match. For a shuttle, bus or train, say how long it takes.
          </p>
          <div className="flex items-end gap-3">
            <Field
              label="To get in"
              hint="ticket, pass or booking"
              className="min-w-0 flex-1"
            >
              <input
                name="entry"
                className="input"
                maxLength={120}
                defaultValue={activity?.entry ?? ""}
                placeholder="Lift ticket"
              />
            </Field>
            <label className="chip min-h-11 shrink-0 cursor-pointer has-checked:border-pine has-checked:bg-pine has-checked:text-white">
              <input
                type="checkbox"
                name="entry_ready"
                defaultChecked={activity?.entry_ready ?? false}
                className="sr-only"
              />
              Have it
            </label>
          </div>
        </div>
      </details>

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
