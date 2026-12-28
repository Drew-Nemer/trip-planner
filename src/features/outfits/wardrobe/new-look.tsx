"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Field } from "@/components/field";
import { SAVE_FAILED_MESSAGE } from "@/components/save-failed";
import type { Person } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { addOutfit } from "../actions";

/** Something a look can be for: a plan, or a day at large. */
export type LookFor = {
  value: string;
  label: string;
  /** What it is saved as: a plan's id, or a day and a place in it. */
  is: string | { day: string; place: number };
};

/**
 * Starts a look and goes straight to dressing it. Nothing has to be typed:
 * without a name it goes by its plan, or by what is put on it.
 */
export function NewLook({
  spaceKey,
  tripId,
  people,
  personId,
  askWho = false,
  offerName = true,
  days,
  start,
}: {
  spaceKey: string;
  tripId: string;
  people: Person[];
  /** Whose wardrobe this is opened from. */
  personId: string | null;
  /** Offers somebody else, where it is not plain whose it will be. */
  askWho?: boolean;
  /** Left out beside a plan, whose name does for now. */
  offerName?: boolean;
  /** What it can be for, day by day. Left out where that is already known. */
  days?: { label: string; options: LookFor[] }[];
  /** What it is for unless something else is picked. */
  start: LookFor;
}) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const asks = askWho && people.length > 1;
  const options = days?.flatMap((day) => day.options) ?? [];

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const typed = new FormData(event.currentTarget);
        const wornFor =
          options.find(({ value }) => value === typed.get("for")) ?? start;
        const who = asks ? String(typed.get("who") ?? "") : personId;
        setFailed(false);
        startTransition(async () => {
          try {
            const added = await addOutfit(
              spaceKey,
              tripId,
              wornFor.is,
              who || null,
              String(typed.get("name") ?? ""),
            );
            router.push(routes.outfit(spaceKey, tripId, added));
          } catch (failure) {
            console.error(failure);
            setFailed(true);
          }
        });
      }}
    >
      <fieldset disabled={pending} className="space-y-4">
        {days && (
          <Field label="For">
            <select
              name="for"
              className="input as-typed"
              defaultValue={start.value}
            >
              {days.map((day) => (
                <optgroup key={day.label} label={day.label}>
                  {day.options.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
        )}
        {asks && (
          <Field label="Who wears it">
            <select
              name="who"
              className="input as-typed"
              defaultValue={personId ?? ""}
            >
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
              <option value="">Anyone</option>
            </select>
          </Field>
        )}
        {offerName && (
          <Field label="Name" hint="optional">
            <input
              name="name"
              className="input as-typed"
              maxLength={80}
              autoComplete="off"
              placeholder="Cozy black"
            />
          </Field>
        )}
        {failed && (
          <p role="alert" className="text-sm text-clay">
            {SAVE_FAILED_MESSAGE} What you typed is still here.
          </p>
        )}
        <button type="submit" className="btn btn-primary w-full">
          {pending ? "Opening…" : offerName ? "Dress it" : "Dress a new look"}
        </button>
      </fieldset>
    </form>
  );
}
