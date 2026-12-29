"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import type { Figure } from "@/features/spaces/avatar";
import { FigurePicker } from "@/features/spaces/figure-picker";
import type { Person } from "@/lib/database.types";
import type { ActionResult } from "@/lib/forms";

/**
 * "This is you". A name Google already gave is shown, not asked for again;
 * only someone who came in without one gets the empty box.
 */
export function YouStep({
  name,
  avatar,
  onName,
  onFigure,
}: {
  /** Null when nobody has said it yet. */
  name: string | null;
  avatar: Person["avatar"];
  onName: (formData: FormData) => Promise<ActionResult>;
  onFigure: (figure: Figure) => Promise<unknown>;
}) {
  const [asking, setAsking] = useState(name === null);
  return (
    <ActionForm action={onName} submitLabel="Next" docked className="space-y-6">
      {asking ? (
        <Field label="First name">
          <input
            name="name"
            className="input"
            required
            maxLength={40}
            defaultValue={name ?? ""}
            autoComplete="given-name"
            // biome-ignore lint/a11y/noAutofocus: they have just asked to change it
            autoFocus={name !== null}
          />
        </Field>
      ) : (
        <div className="flex items-center gap-1">
          <input type="hidden" name="name" value={name ?? ""} />
          <p className="as-typed min-w-0 truncate font-display text-2xl">
            {name}
          </p>
          <button
            type="button"
            className="tool"
            onClick={() => setAsking(true)}
          >
            <Pencil className="size-4" aria-hidden /> Change
          </button>
        </div>
      )}
      <FigurePicker name={name ?? "You"} avatar={avatar} onChange={onFigure} />
    </ActionForm>
  );
}
