import type { Activity } from "@/lib/database.types";

/** What a person can fill in. The rest is kept or worked out by the app. */
type Filled = Omit<
  Activity,
  | "id"
  | "space_id"
  | "trip_id"
  | "created_at"
  | "lat"
  | "lon"
  | "located_as"
  | "entry_ready"
  | "goers"
  | "on_shelf"
  | "place_at"
  | "arrives_at"
  | "goes_to"
  | "skipped_from"
  | "cancel_day"
  | "cancel_time"
>;

const time = (value: string | null) => value?.slice(0, 5) ?? "";

/**
 * A plan as its form sends it. Saving this puts the plan back to how it is
 * now, which is how a change is undone.
 */
export function planForm(plan: Activity): FormData {
  const fields: Record<keyof Filled, string> = {
    title: plan.title,
    category: plan.category,
    status: plan.status,
    day: plan.day,
    start_time: time(plan.start_time),
    end_time: time(plan.end_time),
    end_day: plan.end_day ?? "",
    location: plan.location ?? "",
    url: plan.url ?? "",
    phone: plan.phone ?? "",
    confirmation: plan.confirmation ?? "",
    cost: plan.cost?.toString() ?? "",
    notes: plan.notes ?? "",
    travel_mode: plan.travel_mode ?? "",
    travel_minutes: plan.travel_minutes?.toString() ?? "",
    leave_at: time(plan.leave_at),
    spare_minutes: plan.spare_minutes?.toString() ?? "",
    entry: plan.entry ?? "",
  };
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  // A tick box sends nothing when it is off.
  if (plan.entry_ready) form.set("entry_ready", "on");
  return form;
}

/** Whether two sendings of the form say the same, line endings aside. */
export function sameForm(one: FormData, other: FormData): boolean {
  const said = (form: FormData) =>
    JSON.stringify(
      [...form.entries()]
        .map(([name, value]) => [
          name,
          String(value).replace(/\r\n/g, "\n").trim(),
        ])
        .sort(([a], [b]) => (a < b ? -1 : 1)),
    );
  return said(one) === said(other);
}
