"use client";

import { Plus } from "lucide-react";
import { type ReactNode, useState, useTransition } from "react";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import { saved } from "@/components/save-failed";
import type { ActionResult } from "@/lib/forms";
import { cn } from "@/lib/utils";

const TILE =
  "press flex w-full cursor-pointer flex-col items-center gap-2 rounded-2xl text-center disabled:cursor-default";

/** "Which one is you?": everyone's figure by name, and room for one more. */
export function WhichOne({
  people,
  onPick,
  onNew,
}: {
  /** Each person with their figure, already drawn. */
  people: { id: string; name: string; figure: ReactNode }[];
  onPick: (personId: string) => Promise<unknown>;
  onNew: (formData: FormData) => Promise<ActionResult>;
}) {
  const [picking, startPicking] = useTransition();
  const [picked, setPicked] = useState<string>();
  // With only whoever sent the link here, the guest is always someone else.
  const [asking, setAsking] = useState(people.length < 2);

  return (
    <>
      <ul className="grid grid-cols-3 gap-3">
        {people.map(({ id, name, figure }) => (
          <li key={id}>
            <button
              type="button"
              className={cn(TILE, picking && picked !== id && "opacity-40")}
              disabled={picking}
              onClick={() => {
                setPicked(id);
                startPicking(async () => {
                  await saved(() => onPick(id));
                });
              }}
            >
              {figure}
              <span className="as-typed w-full truncate font-semibold">
                {name}
              </span>
            </button>
          </li>
        ))}
        {!asking && (
          <li>
            <button
              type="button"
              className={TILE}
              disabled={picking}
              onClick={() => setAsking(true)}
            >
              <span className="grid h-40 w-full place-items-center rounded-2xl border border-dashed border-input text-muted-foreground">
                <Plus className="size-6" aria-hidden />
              </span>
              <span className="text-sm text-muted-foreground">
                Someone else
              </span>
            </button>
          </li>
        )}
      </ul>
      {asking && (
        <ActionForm
          action={onNew}
          submitLabel="That’s me"
          className="mt-6 space-y-4"
        >
          <Field label="Someone else? Your first name">
            <input
              name="name"
              className="input"
              required
              maxLength={40}
              autoComplete="given-name"
              // biome-ignore lint/a11y/noAutofocus: they have just asked to type it
              autoFocus={people.length > 1}
            />
          </Field>
        </ActionForm>
      )}
    </>
  );
}
