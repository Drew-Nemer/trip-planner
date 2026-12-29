"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import {
  BAG_KIND_VALUES,
  BAG_KINDS,
  type BagKind,
} from "@/features/packing/bags";
import { PET_KIND_VALUES, PET_KINDS } from "@/features/pets/kinds";
import type { PetKind } from "@/lib/database.types";
import type { ActionResult } from "@/lib/forms";
import { petNameField } from "./usual";

/** The bags offered here. "Something else" needs words, so it is in Profile. */
const BAGS = BAG_KIND_VALUES.filter((kind) => kind !== "other");

const CHIP =
  "chip press min-h-11 cursor-pointer has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-disabled:cursor-default";

/** "What usually comes along": one tap each, and nothing has to be tapped. */
export function AlongStep({
  bags,
  pets,
  onKeep,
}: {
  /** What is saved already, shown as picked and left alone. */
  bags: BagKind[];
  pets: PetKind[];
  onKeep: (formData: FormData) => Promise<ActionResult>;
}) {
  const [tapped, setTapped] = useState<PetKind[]>([]);
  return (
    <ActionForm action={onKeep} submitLabel="Next" docked className="space-y-7">
      <fieldset>
        <legend className="field-label">Bags</legend>
        <div className="flex flex-wrap gap-2">
          {BAGS.map((kind) => {
            const { label, icon: Icon } = BAG_KINDS[kind];
            const kept = bags.includes(kind);
            return (
              <label key={kind} className={CHIP}>
                <input
                  type="checkbox"
                  name="bag"
                  value={kind}
                  defaultChecked={kept}
                  disabled={kept}
                  className="sr-only"
                />
                <Icon className="size-4" aria-hidden /> {label}
              </label>
            );
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend className="field-label">
          Pets, so you know who looks after them
        </legend>
        <div className="flex flex-wrap gap-2">
          {PET_KIND_VALUES.map((kind) => {
            const { label, icon: Icon } = PET_KINDS[kind];
            const kept = pets.includes(kind);
            return (
              <label key={kind} className={CHIP}>
                <input
                  type="checkbox"
                  name="pet"
                  value={kind}
                  defaultChecked={kept}
                  disabled={kept}
                  className="sr-only"
                  onChange={(event) => {
                    const on = event.target.checked;
                    setTapped((was) =>
                      on ? [...was, kind] : was.filter((each) => each !== kind),
                    );
                  }}
                />
                <Icon className="size-4" aria-hidden /> {label}
              </label>
            );
          })}
        </div>
        {tapped.map((kind) => (
          <label key={kind} className="mt-3 block">
            <span className="field-label">
              {PET_KINDS[kind].label}’s name
              <span className="font-normal opacity-80"> · optional</span>
            </span>
            <input
              name={petNameField(kind)}
              className="input"
              maxLength={40}
              autoComplete="off"
            />
          </label>
        ))}
      </fieldset>
    </ActionForm>
  );
}
