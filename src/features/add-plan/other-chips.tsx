"use client";

import { EACH_PERSON } from "@/features/spaces/by-person";
import { addDays, eachDay, formatShortDay, formatTime } from "@/lib/dates";
import { ChipSelect } from "./chip-select";
import { DayChip } from "./plan-chips";

const NONE = "none";

/** A plan that a look can be for. */
export type Dressable = {
  id: string;
  title: string;
  day: string;
  start_time: string | null;
  /** Someone has a look for it already. */
  dressed: boolean;
};
export type Named = { id: string; name: string };

/** Whose it is, where there is more than one to ask about. */
export function WhoChip({
  people,
  who,
  nobody,
  each = false,
  onPick,
}: {
  people: Named[];
  who: string | null;
  /** What it is called when it is nobody's in particular. */
  nobody: string;
  /** Offers one for each of them. */
  each?: boolean;
  onPick: (who: string | null) => void;
}) {
  if (people.length === 0) return null;
  return (
    <ChipSelect
      label="For whom"
      value={who ?? NONE}
      groups={[
        {
          choices: [
            ...people.map(({ id, name }) => ({ value: id, label: name })),
            { value: NONE, label: nobody },
            ...(each && people.length > 1
              ? [{ value: EACH_PERSON, label: "Each of us" }]
              : []),
          ],
        },
      ]}
      onPick={(value) => onPick(value === NONE ? null : value)}
    />
  );
}

/** A look: which day, for what, and who wears it. */
export function LookChips({
  day,
  days,
  plan,
  plans,
  onDay,
  onPlan,
}: {
  day: string;
  days: string[];
  plan: string | null;
  /** That day's. */
  plans: Dressable[];
  onDay: (day: string) => void;
  onPlan: (plan: string | null) => void;
}) {
  return (
    <>
      <DayChip day={day} days={days} onPick={(one) => one && onDay(one)} />
      {plans.length > 0 && (
        <ChipSelect
          label="For which plan"
          says={plans.find(({ id }) => id === plan)?.title ?? "No plan"}
          value={plan ?? NONE}
          groups={[
            {
              choices: [
                ...plans.map(({ id, title, start_time }) => ({
                  value: id,
                  label: start_time
                    ? `${title}, ${formatTime(start_time)}`
                    : title,
                })),
                { value: NONE, label: "No plan" },
              ],
            },
          ]}
          onPick={(value) => onPlan(value === NONE ? null : value)}
        />
      )}
    </>
  );
}

/** Which bag it goes in, or that it can wait. */
export function BagChip({
  bags,
  bag,
  onPick,
}: {
  bags: Named[];
  bag: string | null;
  onPick: (bag: string | null) => void;
}) {
  if (bags.length === 0) return null;
  return (
    <ChipSelect
      label="Bag"
      value={bag ?? NONE}
      groups={[
        {
          choices: [
            { value: NONE, label: "No bag yet" },
            ...bags.map(({ id, name }) => ({ value: id, label: name })),
          ],
        },
      ]}
      onPick={(value) => onPick(value === NONE ? null : value)}
    />
  );
}

/** Two months of days is as far as anyone wants to turn a wheel. */
const FAR = 60;

/** By when a to-do has to be done. */
export function DueChip({
  due,
  today,
  days,
  onPick,
}: {
  due: string | null;
  today: string;
  /** The trip's. */
  days: string[];
  onPick: (due: string | null) => void;
}) {
  const last = days.at(-1) ?? today;
  const far = addDays(today, FAR);
  const before = addDays(days[0], -1);
  const near = last < today ? [today] : eachDay(today, last < far ? last : far);
  const choices = [...new Set([...near, ...(due ? [due] : [])])].sort();
  const words = (day: string) =>
    day === today
      ? "Today"
      : day === addDays(today, 1)
        ? "Tomorrow"
        : formatShortDay(day);
  return (
    <ChipSelect
      label="By when"
      says={due ? `By ${words(due).replace(/^To/, "to")}` : "By when?"}
      value={due ?? NONE}
      groups={[
        { choices: [{ value: NONE, label: "No date" }] },
        ...(before >= today
          ? [
              {
                choices: [
                  {
                    value: `before ${before}`,
                    label: "The day before the trip",
                  },
                ],
              },
            ]
          : []),
        { choices: choices.map((day) => ({ value: day, label: words(day) })) },
      ]}
      onPick={(value) =>
        onPick(value === NONE ? null : value.replace("before ", ""))
      }
    />
  );
}
